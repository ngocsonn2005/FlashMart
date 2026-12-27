using FlashMart.Application.Contracts;
using FlashMart.Application.Interfaces;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FlashMart.Infrastructure.Messaging.Consumers;

public sealed class ReleaseFlashSaleStockConsumer(
    IAppDbContext dbContext,
    IRedisStockService redisStockService,
    ILogger<ReleaseFlashSaleStockConsumer> logger)
    : IConsumer<OrderCancelledEvent>, IConsumer<OrderExpiredEvent>
{
    public Task Consume(ConsumeContext<OrderCancelledEvent> context) =>
        ReleaseAsync(
            context.Message.OrderId,
            context.Message.UserId,
            context.Message.ReleasedItems,
            "cancelled",
            context.CancellationToken);

    public Task Consume(ConsumeContext<OrderExpiredEvent> context) =>
        ReleaseAsync(
            context.Message.OrderId,
            context.Message.UserId,
            context.Message.ReleasedItems,
            "expired",
            context.CancellationToken);

    private async Task ReleaseAsync(
        Guid orderId,
        Guid userId,
        IReadOnlyList<ReleasedOrderItem> releasedItems,
        string trigger,
        CancellationToken cancellationToken)
    {
        var flashItems = releasedItems
            .Where(i => i.FlashSaleItemId.HasValue)
            .ToList();

        if (flashItems.Count == 0)
        {
            return;
        }

        var itemIds = flashItems.Select(i => i.FlashSaleItemId!.Value).Distinct().ToList();
        var saleIdMap = await dbContext.FlashSaleItems
            .AsNoTracking()
            .Where(fsi => itemIds.Contains(fsi.Id))
            .ToDictionaryAsync(fsi => fsi.Id, fsi => fsi.FlashSaleId, cancellationToken);

        foreach (var item in flashItems)
        {
            var fsItemId = item.FlashSaleItemId!.Value;
            if (!saleIdMap.TryGetValue(fsItemId, out var flashSaleId))
            {
                continue;
            }

            var result = await redisStockService.ReleaseFlashSaleAsync(
                flashSaleId,
                fsItemId,
                userId,
                item.Quantity,
                idempotencyKeyToClear: null,
                cancellationToken);

            logger.LogInformation(
                "Released Redis Flash Sale stock ({Trigger}) for OrderId={OrderId}, FlashSaleItemId={ItemId}, Qty={Qty}. RedisStock={Stock}, UserBought={Bought}.",
                trigger,
                orderId,
                fsItemId,
                item.Quantity,
                result.CurrentStock,
                result.CurrentUserBought);
        }
    }
}
