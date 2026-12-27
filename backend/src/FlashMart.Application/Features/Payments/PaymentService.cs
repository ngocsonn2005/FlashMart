using System.Text.Json;
using FlashMart.Application.Contracts;
using FlashMart.Application.Features.Catalog;
using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Domain.Exceptions;
using FluentValidation;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FlashMart.Application.Features.Payments;

public interface IPaymentService
{
    Task<PaymentIntentResponse> CreatePaymentIntentAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        string? headerIdempotencyKey,
        CreatePaymentIntentRequest? request,
        CancellationToken cancellationToken = default);

    Task<WebhookProcessResponse> ProcessWebhookAsync(
        string rawBody,
        string? signatureHeader,
        CancellationToken cancellationToken = default);
}

public sealed class PaymentService(
    IAppDbContext dbContext,
    ITransactionExecutor transactionExecutor,
    IStockOperations stockOperations,
    IDbExceptionClassifier dbExceptionClassifier,
    IHmacSignatureVerifier hmacVerifier,
    ICacheService cacheService,
    IPublishEndpoint publishEndpoint,
    IValidator<PaymentWebhookPayload> webhookValidator,
    ILogger<PaymentService> logger) : IPaymentService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true
    };

    public async Task<PaymentIntentResponse> CreatePaymentIntentAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        string? headerIdempotencyKey,
        CreatePaymentIntentRequest? request,
        CancellationToken cancellationToken = default)
    {
        var order = await dbContext.Orders
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken)
            ?? throw new NotFoundException($"Order '{orderId}' was not found.", "order_not_found");

        if (!isAdmin && order.UserId != requesterUserId)
        {
            throw new ForbiddenException("You do not have permission to create a payment for this order.", "order_access_denied");
        }

        var provider = string.IsNullOrWhiteSpace(request?.Provider)
            ? "mock_pay"
            : request.Provider.Trim().ToLowerInvariant();

        var idempotencyKey = !string.IsNullOrWhiteSpace(headerIdempotencyKey)
            ? headerIdempotencyKey.Trim()
            : !string.IsNullOrWhiteSpace(request?.IdempotencyKey)
                ? request.IdempotencyKey.Trim()
                : $"intent:{order.Id:N}:{provider}";

        if (idempotencyKey.Length > 128)
        {
            throw new BadRequestException("Idempotency-Key cannot exceed 128 characters.", "invalid_idempotency_key");
        }

        // Fast-path idempotent check
        var existingPayment = await dbContext.Payments
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdempotencyKey == idempotencyKey, cancellationToken);

        if (existingPayment is not null)
        {
            if (existingPayment.OrderId != order.Id)
            {
                throw new ConflictException(
                    "Idempotency-Key was already used for a different order.",
                    "idempotency_key_conflict");
            }

            return MapIntent(existingPayment, order);
        }

        if (order.Status != OrderStatus.PendingPayment)
        {
            throw new ConflictException(
                $"Cannot create payment intent for order in status '{order.Status}'.",
                "order_not_payable");
        }

        if (order.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            throw new ConflictException("Order payment window has expired.", "order_expired");
        }

        var payment = new Payment
        {
            Id = Guid.CreateVersion7(),
            OrderId = order.Id,
            Provider = provider,
            IdempotencyKey = idempotencyKey,
            Amount = order.TotalAmount,
            Currency = order.Currency.Trim(),
            Status = PaymentStatus.Pending
        };

        try
        {
            dbContext.Payments.Add(payment);
            await dbContext.SaveChangesAsync(cancellationToken);
            return MapIntent(payment, order);
        }
        catch (DbUpdateException ex) when (dbExceptionClassifier.IsUniqueViolation(ex, "uq_payments_idempotency_key"))
        {
            var replay = await dbContext.Payments
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.IdempotencyKey == idempotencyKey && p.OrderId == order.Id, cancellationToken);

            if (replay is not null)
            {
                return MapIntent(replay, order);
            }

            throw;
        }
    }

    public async Task<WebhookProcessResponse> ProcessWebhookAsync(
        string rawBody,
        string? signatureHeader,
        CancellationToken cancellationToken = default)
    {
        if (!hmacVerifier.Verify(rawBody, signatureHeader))
        {
            logger.LogWarning("Rejected payment webhook due to invalid HMAC-SHA256 signature.");
            throw new UnauthorizedException("Invalid webhook signature.", "invalid_webhook_signature");
        }

        PaymentWebhookPayload payload;
        try
        {
            payload = JsonSerializer.Deserialize<PaymentWebhookPayload>(rawBody, JsonOptions)
                ?? throw new BadRequestException("Webhook payload cannot be empty.", "invalid_webhook_payload");
        }
        catch (JsonException ex)
        {
            throw new BadRequestException($"Malformed webhook JSON: {ex.Message}", "invalid_webhook_payload");
        }

        var validation = await webhookValidator.ValidateAsync(payload, cancellationToken);
        if (!validation.IsValid)
        {
            throw new ValidationException(validation.Errors);
        }

        var providerTxId = payload.ProviderTransactionId.Trim();
        var eventStatus = payload.EventStatus.Trim().ToLowerInvariant();

        // Fast-path idempotency check by provider_transaction_id
        var existingProcessed = await dbContext.Payments
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderTransactionId == providerTxId, cancellationToken);

        if (existingProcessed is not null && existingProcessed.Status != PaymentStatus.Pending)
        {
            return new WebhookProcessResponse(
                Processed: false,
                AlreadyProcessed: true,
                OrderId: existingProcessed.OrderId,
                ProviderTransactionId: providerTxId,
                Status: ToDbPaymentStatus(existingProcessed.Status),
                Message: "Webhook transaction already processed (idempotent no-op).");
        }

        var affectedSlugs = new List<string>();

        try
        {
            var response = await transactionExecutor.ExecuteAsync(async ct =>
            {
                // Re-check inside transaction
                var txExisting = await dbContext.Payments
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.ProviderTransactionId == providerTxId, ct);

                if (txExisting is not null && txExisting.Status != PaymentStatus.Pending)
                {
                    return new WebhookProcessResponse(
                        Processed: false,
                        AlreadyProcessed: true,
                        OrderId: txExisting.OrderId,
                        ProviderTransactionId: providerTxId,
                        Status: ToDbPaymentStatus(txExisting.Status),
                        Message: "Webhook transaction already processed (idempotent no-op).");
                }

                var order = await dbContext.Orders
                    .AsNoTracking()
                    .Include(o => o.Items)
                        .ThenInclude(i => i.Sku)
                            .ThenInclude(s => s.Product)
                    .FirstOrDefaultAsync(o => o.Id == payload.OrderId, ct)
                    ?? throw new NotFoundException($"Order '{payload.OrderId}' was not found.", "order_not_found");

                var now = DateTimeOffset.UtcNow;

                var payment = await ResolveOrCreatePaymentEntityAsync(payload, order, providerTxId, ct);

                if (eventStatus == "failed")
                {
                    payment.ProviderTransactionId = providerTxId;
                    payment.Status = PaymentStatus.Failed;
                    payment.RawWebhookPayload = rawBody;
                    payment.ProcessedAt = now;

                    await dbContext.SaveChangesAsync(ct);

                    return new WebhookProcessResponse(
                        Processed: true,
                        AlreadyProcessed: false,
                        OrderId: order.Id,
                        ProviderTransactionId: providerTxId,
                        Status: "failed",
                        Message: "Payment marked as failed. Order remains pending until expiration.");
                }

                // eventStatus == "succeeded"
                if (payload.Amount != order.TotalAmount)
                {
                    throw new BadRequestException(
                        $"Webhook amount ({payload.Amount}) does not match order total ({order.TotalAmount}).",
                        "amount_mismatch");
                }

                var transitioned = await stockOperations.TryTransitionOrderToPaidAsync(order.Id, ct);
                if (!transitioned)
                {
                    var currentStatus = await dbContext.Orders
                        .AsNoTracking()
                        .Where(o => o.Id == order.Id)
                        .Select(o => o.Status)
                        .FirstAsync(ct);

                    if (currentStatus == OrderStatus.Paid)
                    {
                        return new WebhookProcessResponse(
                            Processed: false,
                            AlreadyProcessed: true,
                            OrderId: order.Id,
                            ProviderTransactionId: providerTxId,
                            Status: "paid",
                            Message: "Order is already paid (idempotent no-op).");
                    }

                    logger.LogCritical(
                        "Late succeeded payment webhook received for non-pending OrderId={OrderId} (Status={Status}, ProviderTxId={TxId}). Manual refund required.",
                        order.Id,
                        currentStatus,
                        providerTxId);

                    return new WebhookProcessResponse(
                        Processed: false,
                        AlreadyProcessed: false,
                        OrderId: order.Id,
                        ProviderTransactionId: providerTxId,
                        Status: "late_payment_requires_refund",
                        Message: $"Order is already '{currentStatus}'. Stock was not deducted; refund required.");
                }

                payment.ProviderTransactionId = providerTxId;
                payment.Status = PaymentStatus.Succeeded;
                payment.RawWebhookPayload = rawBody;
                payment.ProcessedAt = now;

                // Deduct actual stock & release reservation atomically in SkuId order
                foreach (var item in order.Items.OrderBy(i => i.SkuId))
                {
                    var committed = await stockOperations.TryCommitSkuStockAsync(item.SkuId, item.Quantity, ct);
                    if (!committed)
                    {
                        throw new ConflictException(
                            $"Unable to commit stock for SKU '{item.SkuCodeSnapshot}'.",
                            "stock_commit_failed");
                    }

                    affectedSlugs.Add(item.Sku.Product.Slug);
                }

                await publishEndpoint.Publish(new OrderPaidEvent(
                    order.Id,
                    order.OrderNumber,
                    order.UserId,
                    payment.Id,
                    providerTxId,
                    payment.Amount,
                    now), ct);

                await dbContext.SaveChangesAsync(ct);

                return new WebhookProcessResponse(
                    Processed: true,
                    AlreadyProcessed: false,
                    OrderId: order.Id,
                    ProviderTransactionId: providerTxId,
                    Status: "succeeded",
                    Message: "Payment succeeded, order marked paid, and inventory committed.");
            }, cancellationToken: cancellationToken);

            foreach (var slug in affectedSlugs.Distinct(StringComparer.Ordinal))
            {
                await cacheService.RemoveAsync(CatalogService.GetProductCacheKey(slug), cancellationToken);
            }

            return response;
        }
        catch (DbUpdateException ex) when (
            dbExceptionClassifier.IsUniqueViolation(ex, "uq_payments_provider_tx_id") ||
            dbExceptionClassifier.IsUniqueViolation(ex, "uq_payments_one_succeeded_per_order") ||
            dbExceptionClassifier.IsUniqueViolation(ex, "uq_payments_idempotency_key"))
        {
            logger.LogInformation(
                "Concurrent duplicate webhook caught by PostgreSQL unique constraint for OrderId={OrderId}, ProviderTxId={TxId}. Returning idempotent 200 OK.",
                payload.OrderId,
                providerTxId);

            return new WebhookProcessResponse(
                Processed: false,
                AlreadyProcessed: true,
                OrderId: payload.OrderId,
                ProviderTransactionId: providerTxId,
                Status: "succeeded",
                Message: "Concurrent duplicate webhook ignored safely (idempotent no-op).");
        }
    }

    private async Task<Payment> ResolveOrCreatePaymentEntityAsync(
        PaymentWebhookPayload payload,
        Order order,
        string providerTxId,
        CancellationToken cancellationToken)
    {
        Payment? payment = null;

        if (payload.PaymentId.HasValue)
        {
            payment = await dbContext.Payments
                .FirstOrDefaultAsync(p => p.Id == payload.PaymentId.Value && p.OrderId == order.Id, cancellationToken);
        }

        payment ??= await dbContext.Payments
            .Where(p => p.OrderId == order.Id && p.Status == PaymentStatus.Pending)
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (payment is not null)
        {
            return payment;
        }

        var created = new Payment
        {
            Id = Guid.CreateVersion7(),
            OrderId = order.Id,
            Provider = payload.Provider.Trim().ToLowerInvariant(),
            IdempotencyKey = $"webhook:{providerTxId}",
            Amount = payload.Amount,
            Currency = (payload.Currency ?? order.Currency).Trim(),
            Status = PaymentStatus.Pending
        };

        dbContext.Payments.Add(created);
        return created;
    }

    private static PaymentIntentResponse MapIntent(Payment payment, Order order)
    {
        var suggestedTxId = $"mock_tx_{payment.Id:N}";
        return new PaymentIntentResponse(
            payment.Id,
            order.Id,
            order.OrderNumber,
            payment.Provider,
            payment.Amount,
            payment.Currency.Trim(),
            ToDbPaymentStatus(payment.Status),
            payment.IdempotencyKey,
            order.ExpiresAt,
            $"/checkout/mock-pay?paymentId={payment.Id}&orderId={order.Id}",
            suggestedTxId);
    }

    private static string ToDbPaymentStatus(PaymentStatus status) => status switch
    {
        PaymentStatus.Pending => "pending",
        PaymentStatus.Succeeded => "succeeded",
        PaymentStatus.Failed => "failed",
        PaymentStatus.Refunded => "refunded",
        _ => "pending"
    };
}
