using FlashMart.Domain.Exceptions;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FlashMart.Api.Middlewares;

public sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = httpContext.TraceIdentifier;

        if (exception is ValidationException validationException)
        {
            var errors = validationException.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(
                    g => g.Key,
                    g => g.Select(e => e.ErrorMessage).Distinct().ToArray());

            var validationProblem = new ValidationProblemDetails(errors)
            {
                Type = "https://tools.ietf.org/html/rfc7807",
                Title = "Validation failed",
                Status = StatusCodes.Status400BadRequest,
                Instance = httpContext.Request.Path
            };
            validationProblem.Extensions["errorCode"] = "validation_failed";
            validationProblem.Extensions["traceId"] = traceId;

            httpContext.Response.StatusCode = StatusCodes.Status400BadRequest;
            await httpContext.Response.WriteAsJsonAsync(validationProblem, cancellationToken);
            return true;
        }

        var (statusCode, title, detail, errorCode) = exception switch
        {
            AppException appEx => (
                appEx.StatusCode,
                GetTitle(appEx.StatusCode),
                appEx.Message,
                appEx.ErrorCode),
            DbUpdateConcurrencyException => (
                StatusCodes.Status409Conflict,
                "Conflict",
                "The resource was modified concurrently. Please reload and retry.",
                "concurrency_conflict"),
            DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pgUnique } => (
                StatusCodes.Status409Conflict,
                "Conflict",
                $"A duplicate value violates unique constraint '{pgUnique.ConstraintName}'.",
                "unique_violation"),
            DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.CheckViolation } pgCheck } => (
                StatusCodes.Status409Conflict,
                "Conflict",
                $"Operation violated data integrity constraint '{pgCheck.ConstraintName}'.",
                "integrity_constraint_violation"),
            BadHttpRequestException badReq => (
                StatusCodes.Status400BadRequest,
                "Bad Request",
                badReq.Message,
                "bad_request"),
            _ => (
                StatusCodes.Status500InternalServerError,
                "Internal Server Error",
                "An unexpected error occurred while processing the request.",
                "internal_server_error")
        };

        if (statusCode >= 500)
        {
            logger.LogError(exception, "Unhandled exception (TraceId={TraceId})", traceId);
        }
        else
        {
            logger.LogWarning("Handled exception {ErrorCode} ({StatusCode}): {Message}", errorCode, statusCode, detail);
        }

        var problem = new ProblemDetails
        {
            Type = "https://tools.ietf.org/html/rfc7807",
            Title = title,
            Status = statusCode,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problem.Extensions["errorCode"] = errorCode;
        problem.Extensions["traceId"] = traceId;

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }

    private static string GetTitle(int statusCode) => statusCode switch
    {
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        409 => "Conflict",
        422 => "Unprocessable Entity",
        429 => "Too Many Requests",
        _ => "Error"
    };
}
