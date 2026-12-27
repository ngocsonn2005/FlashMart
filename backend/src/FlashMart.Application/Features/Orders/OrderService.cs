using System.Text.Json;
using FlashMart.Application.Common;
using FlashMart.Application.Contracts;
using FlashMart.Application.Features.Catalog;
using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Domain.Exceptions;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace FlashMart.Application.Features.Orders;

public interface IOrderService
{
    Task<CreateOrderResult> CreateOrderAsync(
        Guid userId,
        string? headerIdempotencyKey,
        CreateOrderRequest request,
        CancellationToken cancellationToken = default);

    Task<PagedResult<OrderDto>> GetUserOrdersAsync(
        Guid userId,
        int page = 1,
        int pageSize = 10,
        CancellationToken cancellationToken = default);

    Task<OrderDto> GetOrderByIdAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        CancellationToken cancellationToken = default);

    Task<OrderDto> GetOrderByIdempotencyKeyAsync(
        string idempotencyKey,
        Guid requesterUserId,
        CancellationToken cancellationToken = default);

    Task<OrderDto> CancelOrderAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        CancelOrderRequest? request,
        CancellationToken cancellationToken = default);
}

public sealed class OrderService(
    IAppDbContext dbContext,
    ITransactionExecutor transactionExecutor,
    IStockOperations stockOperations,
    IDbExceptionClassifier dbExceptionClassifier,
    ICacheService cacheService,
    IPublishEndpoint publishEndpoint,
    IOptions<OrderPaymentOptions> options) : IOrderService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly OrderPaymentOptions _options = options.Value;

    public async Task<CreateOrderResult> CreateOrderAsync(
        Guid userId,
        string? headerIdempotencyKey,
        CreateOrderRequest request,
        CancellationToken cancellationToken = default)
    {
        var idempotencyKey = !string.IsNullOrWhiteSpace(headerIdempotencyKey)
            ? headerIdempotencyKey.Trim()
            : request.IdempotencyKey?.Trim();

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            throw new BadRequestException(
                "Idempotency-Key header (or idempotencyKey body field) is required.",
                "idempotency_key_required");
        }

        if (idempotencyKey.Length > 128)
        {
            throw new BadRequestException(
                "Idempotency-Key cannot exceed 128 characters.",
                "invalid_idempotency_key");
        }

        // Fast-path idempotency check
        var existingOrder = await LoadOrderDtoByIdempotencyAsync(userId, idempotencyKey, cancellationToken);
        if (existingOrder is not null)
        {
            return new CreateOrderResult(existingOrder, IsIdempotentReplay: true);
        }

        // Sort by SkuId ascending to prevent PostgreSQL deadlocks under concurrent multi-SKU orders
        var sortedItems = request.Items
            .OrderBy(i => i.SkuId)
            .ToList();

        var skuIds = sortedItems.Select(i => i.SkuId).ToList();
        var affectedSlugs = new HashSet<string>(StringComparer.Ordinal);

        try
        {
            var createdOrderId = await transactionExecutor.ExecuteAsync(async ct =>
            {
                var skus = await dbContext.ProductSkus
                    .AsNoTracking()
                    .Include(s => s.Product)
                    .Where(s => skuIds.Contains(s.Id))
                    .ToDictionaryAsync(s => s.Id, ct);

                var snapshotLines = new List<(ProductSku Sku, int Quantity, decimal? OverrideUnitPrice, Guid? FlashSaleItemId)>(sortedItems.Count);

                foreach (var item in sortedItems)
                {
                    if (!skus.TryGetValue(item.SkuId, out var sku) || !sku.IsActive || sku.Product.Status != ProductStatus.Active)
                    {
                        throw new NotFoundException($"SKU '{item.SkuId}' was not found or is inactive.", "sku_not_found");
                    }

                    var reserved = await stockOperations.TryReserveSkuAsync(sku.Id, item.Quantity, ct);
                    if (!reserved)
                    {
                        throw new ConflictException(
                            $"Insufficient available stock for SKU '{sku.SkuCode}'.",
                            "insufficient_stock");
                    }

                    affectedSlugs.Add(sku.Product.Slug);
                    snapshotLines.Add((sku, item.Quantity, null, null));
                }

                var now = DateTimeOffset.UtcNow;
                var orderId = Guid.CreateVersion7();
                var (orderItems, totalAmount) = OrderPricingHelper.BuildOrderItemsSnapshot(orderId, snapshotLines, now);

                var order = new Order
                {
                    Id = orderId,
                    OrderNumber = OrderPricingHelper.GenerateOrderNumber(now),
                    UserId = userId,
                    Status = OrderStatus.PendingPayment,
                    TotalAmount = totalAmount,
                    Currency = "VND",
                    IdempotencyKey = idempotencyKey,
                    ShippingAddress = JsonSerializer.Serialize(request.ShippingAddress, JsonOptions),
                    CreatedAt = now,
                    UpdatedAt = now,
                    ExpiresAt = now.AddMinutes(_options.OrderPaymentExpirationMinutes),
                    Items = orderItems.ToList()
                };

                dbContext.Orders.Add(order);

                await publishEndpoint.Publish(new OrderCreatedEvent(
                    order.Id,
                    order.OrderNumber,
                    order.UserId,
                    order.TotalAmount,
                    order.ExpiresAt,
                    now), ct);

                await dbContext.SaveChangesAsync(ct);
                return order.Id;
            }, cancellationToken: cancellationToken);

            foreach (var slug in affectedSlugs)
            {
                await cacheService.RemoveAsync(CatalogService.GetProductCacheKey(slug), cancellationToken);
            }

            var createdDto = await LoadOrderDtoByIdAsync(createdOrderId, cancellationToken)
                ?? throw new NotFoundException("Created order could not be loaded.");

            return new CreateOrderResult(createdDto, IsIdempotentReplay: false);
        }
        catch (DbUpdateException ex) when (dbExceptionClassifier.IsUniqueViolation(ex, "uq_orders_user_idempotency"))
        {
            // Concurrent duplicate request race: transaction was rolled back (no double stock reserve).
            var replayOrder = await LoadOrderDtoByIdempotencyAsync(userId, idempotencyKey, cancellationToken);
            if (replayOrder is not null)
            {
                return new CreateOrderResult(replayOrder, IsIdempotentReplay: true);
            }

            throw;
        }
    }

    public async Task<PagedResult<OrderDto>> GetUserOrdersAsync(
        Guid userId,
        int page = 1,
        int pageSize = 10,
        CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var query = dbContext.Orders
            .AsNoTracking()
            .Where(o => o.UserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .ToListAsync(cancellationToken);

        var items = orders.Select(MapOrder).ToList();
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);

        return new PagedResult<OrderDto>(items, page, pageSize, totalCount, totalPages);
    }

    public async Task<OrderDto> GetOrderByIdAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        CancellationToken cancellationToken = default)
    {
        var order = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken)
            ?? throw new NotFoundException($"Order '{orderId}' was not found.", "order_not_found");

        if (!isAdmin && order.UserId != requesterUserId)
        {
            throw new ForbiddenException("You do not have permission to access this order.", "order_access_denied");
        }

        return MapOrder(order);
    }

    public async Task<OrderDto> GetOrderByIdempotencyKeyAsync(
        string idempotencyKey,
        Guid requesterUserId,
        CancellationToken cancellationToken = default)
    {
        var order = await LoadOrderDtoByIdempotencyAsync(requesterUserId, idempotencyKey.Trim(), cancellationToken)
            ?? throw new NotFoundException($"Order for idempotency key '{idempotencyKey}' was not found.", "order_not_found");

        return order;
    }

    public async Task<OrderDto> CancelOrderAsync(
        Guid orderId,
        Guid requesterUserId,
        bool isAdmin,
        CancelOrderRequest? request,
        CancellationToken cancellationToken = default)
    {
        var orderSnapshot = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Sku)
                    .ThenInclude(s => s.Product)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken)
            ?? throw new NotFoundException($"Order '{orderId}' was not found.", "order_not_found");

        if (!isAdmin && orderSnapshot.UserId != requesterUserId)
        {
            throw new ForbiddenException("You do not have permission to cancel this order.", "order_access_denied");
        }

        var reason = string.IsNullOrWhiteSpace(request?.Reason)
            ? "Cancelled by user"
            : request.Reason.Trim();

        if (reason.Length > 255)
        {
            reason = reason[..255];
        }

        var affectedSlugs = orderSnapshot.Items
            .Select(i => i.Sku.Product.Slug)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        await transactionExecutor.ExecuteAsync(async ct =>
        {
            var transitioned = await stockOperations.TryTransitionOrderToCancelledAsync(orderId, reason, ct);
            if (!transitioned)
            {
                var currentStatus = await dbContext.Orders
                    .AsNoTracking()
                    .Where(o => o.Id == orderId)
                    .Select(o => o.Status)
                    .FirstOrDefaultAsync(ct);

                throw new ConflictException(
                    $"Order cannot be cancelled while in status '{ToDbOrderStatus(currentStatus)}'.",
                    "order_not_cancellable");
            }

            var releasedItems = new List<ReleasedOrderItem>(orderSnapshot.Items.Count);
            foreach (var item in orderSnapshot.Items.OrderBy(i => i.SkuId))
            {
                await stockOperations.TryReleaseSkuReservationAsync(item.SkuId, item.Quantity, ct);

                if (item.FlashSaleItemId.HasValue)
                {
                    await stockOperations.TryReleaseFlashSaleSoldCountAsync(item.FlashSaleItemId.Value, item.Quantity, ct);
                }

                releasedItems.Add(new ReleasedOrderItem(item.SkuId, item.FlashSaleItemId, item.Quantity));
            }

            await publishEndpoint.Publish(new OrderCancelledEvent(
                orderId,
                orderSnapshot.UserId,
                reason,
                releasedItems,
                DateTimeOffset.UtcNow), ct);

            await dbContext.SaveChangesAsync(ct);
        }, cancellationToken: cancellationToken);

        foreach (var slug in affectedSlugs)
        {
            await cacheService.RemoveAsync(CatalogService.GetProductCacheKey(slug), cancellationToken);
        }

        return await LoadOrderDtoByIdAsync(orderId, cancellationToken)
            ?? throw new NotFoundException($"Order '{orderId}' was not found.", "order_not_found");
    }

    private async Task<OrderDto?> LoadOrderDtoByIdempotencyAsync(
        Guid userId,
        string idempotencyKey,
        CancellationToken cancellationToken)
    {
        var order = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.UserId == userId && o.IdempotencyKey == idempotencyKey, cancellationToken);

        return order is null ? null : MapOrder(order);
    }

    private async Task<OrderDto?> LoadOrderDtoByIdAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await dbContext.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);

        return order is null ? null : MapOrder(order);
    }

    internal static OrderDto MapOrder(Order order)
    {
        ShippingAddressDto? shippingAddress = null;
        if (!string.IsNullOrWhiteSpace(order.ShippingAddress))
        {
            shippingAddress = JsonSerializer.Deserialize<ShippingAddressDto>(order.ShippingAddress, JsonOptions);
        }

        return new OrderDto(
            order.Id,
            order.OrderNumber,
            order.UserId,
            ToDbOrderStatus(order.Status),
            order.TotalAmount,
            order.Currency.Trim(),
            order.IdempotencyKey,
            shippingAddress,
            order.ExpiresAt,
            order.PaidAt,
            order.CancelledAt,
            order.CancelReason,
            order.Version,
            order.CreatedAt,
            order.Items
                .OrderBy(i => i.SkuCodeSnapshot)
                .Select(i => new OrderItemDto(
                    i.Id,
                    i.SkuId,
                    i.FlashSaleItemId,
                    i.ProductNameSnapshot,
                    i.SkuCodeSnapshot,
                    DeserializeAttributes(i.AttributesSnapshot),
                    i.UnitPrice,
                    i.OriginalUnitPrice,
                    i.Quantity,
                    i.LineTotal > 0 ? i.LineTotal : i.UnitPrice * i.Quantity))
                .ToList(),
            order.Payments
                .OrderByDescending(p => p.CreatedAt)
                .Select(p => new OrderPaymentSummaryDto(
                    p.Id,
                    p.Provider,
                    p.ProviderTransactionId,
                    p.Amount,
                    p.Currency.Trim(),
                    ToDbPaymentStatus(p.Status),
                    p.ProcessedAt,
                    p.CreatedAt))
                .ToList());
    }

    private static Dictionary<string, JsonElement> DeserializeAttributes(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return [];
        }

        return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json, JsonOptions) ?? [];
    }

    private static string ToDbOrderStatus(OrderStatus status) => status switch
    {
        OrderStatus.PendingPayment => "pending_payment",
        OrderStatus.Paid => "paid",
        OrderStatus.Cancelled => "cancelled",
        OrderStatus.Expired => "expired",
        _ => "pending_payment"
    };

    private static string ToDbPaymentStatus(PaymentStatus status) => status switch
    {
        PaymentStatus.Pending => "pending",
        PaymentStatus.Succeeded => "succeeded",
        PaymentStatus.Failed => "failed",
        PaymentStatus.Refunded => "refunded",
        _ => "pending"
    };
}
