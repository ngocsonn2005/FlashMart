namespace FlashMart.Domain.Exceptions;

public abstract class AppException(string message, int statusCode, string errorCode)
    : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string ErrorCode { get; } = errorCode;
}

public sealed class BadRequestException(string message, string errorCode = "bad_request")
    : AppException(message, 400, errorCode);

public sealed class UnauthorizedException(string message, string errorCode = "unauthorized")
    : AppException(message, 401, errorCode);

public sealed class ForbiddenException(string message, string errorCode = "forbidden")
    : AppException(message, 403, errorCode);

public sealed class NotFoundException(string message, string errorCode = "not_found")
    : AppException(message, 404, errorCode);

public sealed class ConflictException(string message, string errorCode = "conflict")
    : AppException(message, 409, errorCode);
