namespace FlashMart.Application.Interfaces;

public enum FlashSaleReserveStatus
{
    Reserved = 1,
    AlreadyReservedIdempotent = 2,
    SoldOut = 0,
    UserLimitExceeded = -1,
    NotWarmedUp = -2
}

public sealed record FlashSaleReserveLuaResult(
    FlashSaleReserveStatus Status,
    int RemainingStock)
{
    public static FlashSaleReserveLuaResult FromLuaCode(long code, long remainingStock)
    {
        var status = code switch
        {
            2 => FlashSaleReserveStatus.AlreadyReservedIdempotent,
            1 => FlashSaleReserveStatus.Reserved,
            0 => FlashSaleReserveStatus.SoldOut,
            -1 => FlashSaleReserveStatus.UserLimitExceeded,
            -2 => FlashSaleReserveStatus.NotWarmedUp,
            _ => throw new InvalidOperationException($"Unexpected Lua status code: {code}")
        };

        return new FlashSaleReserveLuaResult(status, (int)Math.Max(0, remainingStock));
    }
}

public sealed record FlashSaleReleaseLuaResult(
    int CurrentStock,
    int CurrentUserBought);

public sealed record FlashSaleItemWarmupMeta(
    Guid FlashSaleId,
    Guid FlashSaleItemId,
    Guid SkuId,
    decimal FlashPrice,
    int PerUserLimit,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt);

public interface IRedisStockService
{
    Task WarmupFlashSaleItemAsync(
        FlashSaleItemWarmupMeta meta,
        int availableStock,
        TimeSpan ttl,
        CancellationToken cancellationToken = default);

    Task<FlashSaleItemWarmupMeta?> GetFlashSaleItemMetaAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyDictionary<Guid, int>> GetFlashSaleStocksAsync(
        IReadOnlyList<(Guid FlashSaleId, Guid FlashSaleItemId)> items,
        CancellationToken cancellationToken = default);

    Task<FlashSaleReserveLuaResult> ReserveFlashSaleAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        string idempotencyKey,
        int quantity,
        int perUserLimit,
        TimeSpan userQuotaTtl,
        CancellationToken cancellationToken = default);

    Task<FlashSaleReleaseLuaResult> ReleaseFlashSaleAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        int quantity,
        string? idempotencyKeyToClear = null,
        CancellationToken cancellationToken = default);
}
