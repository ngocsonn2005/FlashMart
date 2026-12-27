using System.Data;

namespace FlashMart.Application.Interfaces;

public interface ITransactionExecutor
{
    Task<TResult> ExecuteAsync<TResult>(
        Func<CancellationToken, Task<TResult>> action,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken cancellationToken = default);

    Task ExecuteAsync(
        Func<CancellationToken, Task> action,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken cancellationToken = default);
}

public interface IHmacSignatureVerifier
{
    string ComputeSignature(string rawPayload);
    bool Verify(string rawPayload, string? providedSignature);
}

public interface IStockOperations
{
    Task<bool> TryReserveSkuAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default);
    Task<bool> TryReleaseSkuReservationAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default);
    Task<bool> TryCommitSkuStockAsync(Guid skuId, int quantity, CancellationToken cancellationToken = default);
    Task<bool> TryReserveFlashSaleItemAsync(Guid flashSaleItemId, int quantity, CancellationToken cancellationToken = default);
    Task<bool> TryReleaseFlashSaleSoldCountAsync(Guid flashSaleItemId, int quantity, CancellationToken cancellationToken = default);
    Task<bool> TryTransitionOrderToCancelledAsync(Guid orderId, string? reason, CancellationToken cancellationToken = default);
    Task<bool> TryTransitionOrderToPaidAsync(Guid orderId, CancellationToken cancellationToken = default);
    Task<bool> TryTransitionOrderToExpiredAsync(Guid orderId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Guid>> LockExpiredPendingOrderIdsAsync(int batchSize, CancellationToken cancellationToken = default);
}
