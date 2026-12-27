namespace FlashMart.Application.Interfaces;

public interface IDbExceptionClassifier
{
    bool IsUniqueViolation(Exception exception, string? constraintName = null);
}
