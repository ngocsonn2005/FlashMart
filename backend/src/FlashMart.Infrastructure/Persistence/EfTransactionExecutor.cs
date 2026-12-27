using System.Data;
using FlashMart.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FlashMart.Infrastructure.Persistence;

public sealed class EfTransactionExecutor(AppDbContext dbContext) : ITransactionExecutor
{
    public async Task<TResult> ExecuteAsync<TResult>(
        Func<CancellationToken, Task<TResult>> action,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken cancellationToken = default)
    {
        // When running inside an ambient transaction (e.g., MassTransit EF Core Inbox/Outbox),
        // use a PostgreSQL savepoint so failures roll back only our work without detaching InboxState.
        var existingTx = dbContext.Database.CurrentTransaction;
        if (existingTx is not null)
        {
            var savepointName = $"sp_{Guid.NewGuid():N}"[..24];
            var trackedBefore = dbContext.ChangeTracker.Entries().Select(e => e.Entity).ToHashSet();
            await existingTx.CreateSavepointAsync(savepointName, cancellationToken);
            try
            {
                var result = await action(cancellationToken);
                await existingTx.ReleaseSavepointAsync(savepointName, cancellationToken);
                return result;
            }
            catch
            {
                await existingTx.RollbackToSavepointAsync(savepointName, cancellationToken);
                foreach (var entry in dbContext.ChangeTracker.Entries().ToList())
                {
                    if (!trackedBefore.Contains(entry.Entity))
                    {
                        entry.State = EntityState.Detached;
                    }
                }
                throw;
            }
        }

        var strategy = dbContext.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(isolationLevel, cancellationToken);
            try
            {
                var result = await action(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return result;
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                dbContext.ChangeTracker.Clear();
                throw;
            }
        });
    }

    public async Task ExecuteAsync(
        Func<CancellationToken, Task> action,
        IsolationLevel isolationLevel = IsolationLevel.ReadCommitted,
        CancellationToken cancellationToken = default)
    {
        await ExecuteAsync(async ct =>
        {
            await action(ct);
            return true;
        }, isolationLevel, cancellationToken);
    }
}
