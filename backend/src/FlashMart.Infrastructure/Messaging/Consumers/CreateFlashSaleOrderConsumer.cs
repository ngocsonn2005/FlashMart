using System.Text.Json;
using FlashMart.Application.Common;
using FlashMart.Application.Contracts;
using FlashMart.Application.Features.Catalog;
using FlashMart.Application.Features.Orders;
using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace FlashMart.Infrastructure.Messaging.Consumers;

public sealed class CreateFlashSaleOrderConsumer(
    IAppDbContext dbContext,
    ITransactionExecutor transactionExecutor,
    IStockOperations stockOperations,
    IDbExceptionClassifier dbExceptionClassifier,
    IRedisStockService redisStockService,
    ICacheService cacheService,
    IOptions<OrderPaymentOptions> options,
    ILogger<CreateFlashSaleOrderConsumer> logger) : IConsumer<FlashSaleReservedEvent>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly OrderPaymentOptions _options = options.Value;

    public async Task Consume(ConsumeContext<FlashSaleReservedEvent> context)
    {
        var msg = context.Message;
        var ct = context.CancellationToken;

        // Idempotency guard against duplicate deliveries
        var alreadyExists = await dbContext.Orders
            .AsNoTracking()
            .AnyAsync(o => o.UserId == msg.UserId && o.IdempotencyKey == msg.IdempotencyKey, ct);

        if (alreadyExists)
        {
            logger.LogInformation(
                "FlashSaleReservedEvent already materialized for UserId={UserId}, IdempotencyKey={Key}. Skipping.",
                msg.UserId,
                msg.IdempotencyKey);
            return;
        }

        string? affectedSlug = null;

        try
        {
            await transactionExecutor.ExecuteAsync(async txCt =>
            {
                var fsItem = await dbContext.FlashSaleItems
                    .AsNoTracking()
                    .Include(i => i.Sku)
                        .ThenInclude(s => s.Product)
                    .FirstOrDefaultAsync(
                        i => i.Id == msg.FlashSaleItemId && i.FlashSaleId == msg.FlashSaleId,
                        txCt);

                if (fsItem is null || !fsItem.Sku.IsActive)
                {
                    throw new FlashSaleTerminalRejectionException(
                        $"FlashSaleItem '{msg.FlashSaleItemId}' or SKU '{msg.SkuId}' is no longer available.");
                }

                // Conditional atomic update #1: flash_sale_items.sold_count <= sale_stock
                var fsReserved = await stockOperations.TryReserveFlashSaleItemAsync(fsItem.Id, msg.Quantity, txCt);
                if (!fsReserved)
                {
                    throw new FlashSaleTerminalRejectionException(
                        $"DB flash_sale_items quota exhausted for item '{fsItem.Id}'.");
                }

                // Conditional atomic update #2: product_skus.reserved_quantity <= stock_quantity
                var skuReserved = await stockOperations.TryReserveSkuAsync(fsItem.SkuId, msg.Quantity, txCt);
                if (!skuReserved)
                {
                    throw new FlashSaleTerminalRejectionException(
                        $"DB product_skus inventory exhausted for SKU '{fsItem.Sku.SkuCode}'.");
                }

                var now = DateTimeOffset.UtcNow;
                var orderId = msg.ReservationId == Guid.Empty ? Guid.CreateVersion7() : msg.ReservationId;

                var (orderItems, totalAmount) = OrderPricingHelper.BuildOrderItemsSnapshot(
                    orderId,
                    [(fsItem.Sku, msg.Quantity, fsItem.FlashPrice, fsItem.Id)],
                    now);

                var order = new Order
                {
                    Id = orderId,
                    OrderNumber = OrderPricingHelper.GenerateOrderNumber(now),
                    UserId = msg.UserId,
                    Status = OrderStatus.PendingPayment,
                    TotalAmount = totalAmount,
                    Currency = "VND",
                    IdempotencyKey = msg.IdempotencyKey,
                    ShippingAddress = JsonSerializer.Serialize(msg.ShippingAddress, JsonOptions),
                    CreatedAt = now,
                    UpdatedAt = now,
                    ExpiresAt = now.AddMinutes(_options.FlashSalePaymentExpirationMinutes),
                    Items = orderItems.ToList()
                };

                dbContext.Orders.Add(order);
                await dbContext.SaveChangesAsync(txCt);

                affectedSlug = fsItem.Sku.Product.Slug;
            }, cancellationToken: ct);

            if (!string.IsNullOrEmpty(affectedSlug))
            {
                await cacheService.RemoveAsync(CatalogService.GetProductCacheKey(affectedSlug), ct);
            }

            logger.LogInformation(
                "Materialized Flash Sale OrderId={OrderId} for UserId={UserId}, FlashSaleItemId={ItemId}, Qty={Qty}.",
                msg.ReservationId,
                msg.UserId,
                msg.FlashSaleItemId,
                msg.Quantity);
        }
        catch (DbUpdateException ex) when (dbExceptionClassifier.IsUniqueViolation(ex, "uq_orders_user_idempotency"))
        {
            logger.LogInformation(
                "Duplicate FlashSaleReservedEvent caught by uq_orders_user_idempotency for UserId={UserId}, Key={Key}.",
                msg.UserId,
                msg.IdempotencyKey);
        }
        catch (FlashSaleTerminalRejectionException ex)
        {
            // Terminal business rejection: compensate Redis stock & user quota immediately.
            // Transient DB/network errors intentionally propagate so MassTransit retries them.
            logger.LogWarning(
                ex,
                "Terminal rejection persisting Flash Sale order ReservationId={ReservationId}. Compensating Redis stock & user quota.",
                msg.ReservationId);

            await redisStockService.ReleaseFlashSaleAsync(
                msg.FlashSaleId,
                msg.FlashSaleItemId,
                msg.UserId,
                msg.Quantity,
                idempotencyKeyToClear: msg.IdempotencyKey,
                CancellationToken.None);
        }
    }

    private sealed class FlashSaleTerminalRejectionException(string message) : Exception(message);
}
