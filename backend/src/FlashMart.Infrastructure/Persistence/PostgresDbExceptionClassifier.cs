using FlashMart.Application.Interfaces;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FlashMart.Infrastructure.Persistence;

public sealed class PostgresDbExceptionClassifier : IDbExceptionClassifier
{
    public bool IsUniqueViolation(Exception exception, string? constraintName = null)
    {
        var pg = exception as PostgresException
            ?? (exception as DbUpdateException)?.InnerException as PostgresException;

        if (pg is null || pg.SqlState != PostgresErrorCodes.UniqueViolation)
        {
            return false;
        }

        return constraintName is null
            || string.Equals(pg.ConstraintName, constraintName, StringComparison.OrdinalIgnoreCase);
    }
}
