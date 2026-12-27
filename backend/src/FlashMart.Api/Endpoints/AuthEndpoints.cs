using System.Security.Claims;
using FlashMart.Api.Filters;
using FlashMart.Api.Security;
using FlashMart.Application.Features.Auth;

namespace FlashMart.Api.Endpoints;

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth")
            .WithTags("Auth");

        group.MapPost("/register", async (
            RegisterRequest request,
            HttpContext httpContext,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var response = await authService.RegisterAsync(
                request,
                httpContext.Connection.RemoteIpAddress?.ToString(),
                httpContext.Request.Headers.UserAgent.ToString(),
                ct);

            return Results.Created("/api/v1/auth/me", response);
        })
        .AddEndpointFilter<ValidationFilter<RegisterRequest>>()
        .WithName("Register")
        .Produces<AuthResponse>(StatusCodes.Status201Created)
        .ProducesProblem(StatusCodes.Status400BadRequest)
        .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/login", async (
            LoginRequest request,
            HttpContext httpContext,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var response = await authService.LoginAsync(
                request,
                httpContext.Connection.RemoteIpAddress?.ToString(),
                httpContext.Request.Headers.UserAgent.ToString(),
                ct);

            return Results.Ok(response);
        })
        .AddEndpointFilter<ValidationFilter<LoginRequest>>()
        .WithName("Login")
        .Produces<AuthResponse>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/refresh", async (
            RefreshTokenRequest request,
            HttpContext httpContext,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var response = await authService.RefreshAsync(
                request,
                httpContext.Connection.RemoteIpAddress?.ToString(),
                httpContext.Request.Headers.UserAgent.ToString(),
                ct);

            return Results.Ok(response);
        })
        .AddEndpointFilter<ValidationFilter<RefreshTokenRequest>>()
        .WithName("RefreshToken")
        .Produces<AuthResponse>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/logout", async (
            LogoutRequest? request,
            ClaimsPrincipal user,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var userId = user.GetRequiredUserId();
            await authService.LogoutAsync(userId, request ?? new LogoutRequest(null), ct);
            return Results.NoContent();
        })
        .RequireAuthorization(AuthorizationPolicies.Customer)
        .WithName("Logout")
        .Produces(StatusCodes.Status204NoContent)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/me", async (
            ClaimsPrincipal user,
            IAuthService authService,
            CancellationToken ct) =>
        {
            var userId = user.GetRequiredUserId();
            var profile = await authService.GetMeAsync(userId, ct);
            return Results.Ok(profile);
        })
        .RequireAuthorization(AuthorizationPolicies.Customer)
        .WithName("GetCurrentUser")
        .Produces<UserDto>(StatusCodes.Status200OK)
        .ProducesProblem(StatusCodes.Status401Unauthorized);

        return app;
    }
}
