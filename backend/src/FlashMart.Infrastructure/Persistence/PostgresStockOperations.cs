using FlashMart.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FlashMart.Infrastructure.Persistence;

public sealed class PostgresStockOperations(AppDbContext dbContext) : IStockOperations
{
    public async Task<bool> TryReserveSkuAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE product_skus
            SET reserved_quantity = reserved_quantity + {quantity},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {skuId}
              AND is_active = TRUE
              AND (stock_quantity - reserved_quantity) >= {quantity}
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryReleaseSkuReservationAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE product_skus
            SET reserved_quantity = reserved_quantity - {quantity},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {skuId}
              AND reserved_quantity >= {quantity}
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryCommitSkuStockAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE product_skus
            SET stock_quantity = stock_quantity - {quantity},
                reserved_quantity = reserved_quantity - {quantity},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {skuId}
              AND stock_quantity >= {quantity}
              AND reserved_quantity >= {quantity}
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryReserveFlashSaleItemAsync(
        Guid flashSaleItemId,
        int quantity,
        CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE flash_sale_items
            SET sold_count = sold_count + {quantity},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {flashSaleItemId}
              AND (sale_stock - sold_count) >= {quantity}
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryReleaseFlashSaleSoldCountAsync(
        Guid flashSaleItemId,
        int quantity,
        CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE flash_sale_items
            SET sold_count = sold_count - {quantity},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {flashSaleItemId}
              AND sold_count >= {quantity}
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryTransitionOrderToCancelledAsync(
        Guid orderId,
        string? reason,
        CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE orders
            SET status = 'cancelled',
                cancelled_at = NOW(),
                cancel_reason = {reason},
                version = version + 1,
                updated_at = NOW()
            WHERE id = {orderId}
              AND status = 'pending_payment'
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryTransitionOrderToPaidAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE orders
            SET status = 'paid',
                paid_at = NOW(),
                version = version + 1,
                updated_at = NOW()
            WHERE id = {orderId}
              AND status = 'pending_payment'
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<bool> TryTransitionOrderToExpiredAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        var affected = await dbContext.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE orders
            SET status = 'expired',
                cancel_reason = 'Payment window expired',
                version = version + 1,
                updated_at = NOW()
            WHERE id = {orderId}
              AND status = 'pending_payment'
            """, cancellationToken);

        return affected == 1;
    }

    public async Task<IReadOnlyList<Guid>> LockExpiredPendingOrderIdsAsync(
        int batchSize,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.Database
            .SqlQuery<Guid>($"""
                SELECT id AS "Value"
                FROM orders
                WHERE status = 'pending_payment'
                  AND expires_at <= NOW()
                ORDER BY expires_at ASC
                LIMIT {batchSize}
                FOR UPDATE SKIP LOCKED
                """)
            .ToListAsync(cancellationToken);
    }
}
