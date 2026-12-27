using FlashMart.Application.Common;
using FlashMart.Application.Contracts;
using FlashMart.Application.Features.Catalog;
using FlashMart.Application.Interfaces;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace FlashMart.Infrastructure.BackgroundJobs;

public sealed class OrderExpirationProcessor(
    IAppDbContext dbContext,
    ITransactionExecutor transactionExecutor,
    IStockOperations stockOperations,
    ICacheService cacheService,
    IPublishEndpoint publishEndpoint,
    ILogger<OrderExpirationProcessor> logger)
{
    public async Task<int> ProcessBatchAsync(int batchSize = 50, CancellationToken cancellationToken = default)
    {
        var affectedSlugs = new HashSet<string>(StringComparer.Ordinal);

        var expiredCount = await transactionExecutor.ExecuteAsync(async ct =>
        {
            var lockedOrderIds = await stockOperations.LockExpiredPendingOrderIdsAsync(batchSize, ct);
            if (lockedOrderIds.Count == 0)
            {
                return 0;
            }

            var orders = await dbContext.Orders
                .AsNoTracking()
                .Where(o => lockedOrderIds.Contains(o.Id))
                .Include(o => o.Items)
                    .ThenInclude(i => i.Sku)
                        .ThenInclude(s => s.Product)
                .ToListAsync(ct);

            var count = 0;
            var now = DateTimeOffset.UtcNow;

            foreach (var order in orders)
            {
                var transitioned = await stockOperations.TryTransitionOrderToExpiredAsync(order.Id, ct);
                if (!transitioned)
                {
                    continue;
                }

                var releasedItems = new List<ReleasedOrderItem>(order.Items.Count);

                foreach (var item in order.Items.OrderBy(i => i.SkuId))
                {
                    await stockOperations.TryReleaseSkuReservationAsync(item.SkuId, item.Quantity, ct);

                    if (item.FlashSaleItemId.HasValue)
                    {
                        await stockOperations.TryReleaseFlashSaleSoldCountAsync(
                            item.FlashSaleItemId.Value,
                            item.Quantity,
                            ct);
                    }

                    affectedSlugs.Add(item.Sku.Product.Slug);
                    releasedItems.Add(new ReleasedOrderItem(item.SkuId, item.FlashSaleItemId, item.Quantity));
                }

                await publishEndpoint.Publish(new OrderExpiredEvent(
                    order.Id,
                    order.UserId,
                    releasedItems,
                    now), ct);

                count++;
            }

            if (count > 0)
            {
                await dbContext.SaveChangesAsync(ct);
            }

            return count;
        }, cancellationToken: cancellationToken);

        foreach (var slug in affectedSlugs)
        {
            await cacheService.RemoveAsync(CatalogService.GetProductCacheKey(slug), cancellationToken);
        }

        if (expiredCount > 0)
        {
            logger.LogInformation(
                "OrderExpirationProcessor expired {Count} pending order(s) and released reserved inventory.",
                expiredCount);
        }

        return expiredCount;
    }
}

public sealed class OrderExpirationWorker(
    IServiceScopeFactory scopeFactory,
    IOptions<OrderPaymentOptions> options,
    ILogger<OrderExpirationWorker> logger) : BackgroundService
{
    private const int BatchSize = 50;
    private readonly TimeSpan _interval = TimeSpan.FromSeconds(
        Math.Max(5, options.Value.ExpirationWorkerIntervalSeconds));

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation(
            "OrderExpirationWorker started (interval: {IntervalSeconds}s, batchSize: {BatchSize}).",
            _interval.TotalSeconds,
            BatchSize);

        using var timer = new PeriodicTimer(_interval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await DrainExpiredOrdersAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error occurred while expiring overdue pending orders.");
            }

            try
            {
                await timer.WaitForNextTickAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }

    private async Task DrainExpiredOrdersAsync(CancellationToken cancellationToken)
    {
        while (!cancellationToken.IsCancellationRequested)
        {
            using var scope = scopeFactory.CreateScope();
            var processor = scope.ServiceProvider.GetRequiredService<OrderExpirationProcessor>();
            var processed = await processor.ProcessBatchAsync(BatchSize, cancellationToken);

            if (processed < BatchSize)
            {
                break;
            }
        }
    }
}
