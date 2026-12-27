namespace FlashMart.Application.Features.Auth;

public sealed record RegisterRequest(
    string Email,
    string Password,
    string FullName,
    string? Phone);

public sealed record LoginRequest(
    string Email,
    string Password);

public sealed record RefreshTokenRequest(
    string RefreshToken);

public sealed record LogoutRequest(
    string? RefreshToken);

public sealed record UserDto(
    Guid Id,
    string Email,
    string FullName,
    string? Phone,
    string Role,
    DateTimeOffset CreatedAt);

public sealed record AuthResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt,
    UserDto User);
