using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FlashMart.Application.Features.Auth;

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(
        RegisterRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default);

    Task<AuthResponse> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default);

    Task<AuthResponse> RefreshAsync(
        RefreshTokenRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default);

    Task LogoutAsync(
        Guid userId,
        LogoutRequest request,
        CancellationToken cancellationToken = default);

    Task<UserDto> GetMeAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed class AuthService(
    IAppDbContext dbContext,
    IPasswordHasherService passwordHasher,
    IJwtTokenService jwtTokenService,
    ILogger<AuthService> logger) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(
        RegisterRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var emailExists = await dbContext.Users
            .AnyAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        if (emailExists)
        {
            throw new ConflictException("An account with this email already exists.", "email_already_exists");
        }

        var user = new User
        {
            Email = normalizedEmail,
            FullName = request.FullName.Trim(),
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            Role = UserRole.Customer,
            IsActive = true
        };

        user.PasswordHash = passwordHasher.HashPassword(user, request.Password);

        var (rawRefreshToken, refreshTokenEntity) = CreateRefreshTokenEntity(
            user.Id,
            tokenFamilyId: Guid.CreateVersion7(),
            ipAddress,
            userAgent);

        dbContext.Users.Add(user);
        dbContext.RefreshTokens.Add(refreshTokenEntity);
        await dbContext.SaveChangesAsync(cancellationToken);

        var accessToken = jwtTokenService.GenerateAccessToken(user, out var accessExpiresAt);
        return new AuthResponse(
            accessToken,
            accessExpiresAt,
            rawRefreshToken,
            refreshTokenEntity.ExpiresAt,
            MapUser(user));
    }

    public async Task<AuthResponse> LoginAsync(
        LoginRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var user = await dbContext.Users
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        if (user is null || !passwordHasher.VerifyPassword(user, user.PasswordHash, request.Password))
        {
            throw new UnauthorizedException("Invalid email or password.", "invalid_credentials");
        }

        if (!user.IsActive)
        {
            throw new ForbiddenException("This account has been deactivated.", "account_inactive");
        }

        var (rawRefreshToken, refreshTokenEntity) = CreateRefreshTokenEntity(
            user.Id,
            tokenFamilyId: Guid.CreateVersion7(),
            ipAddress,
            userAgent);

        dbContext.RefreshTokens.Add(refreshTokenEntity);
        await dbContext.SaveChangesAsync(cancellationToken);

        var accessToken = jwtTokenService.GenerateAccessToken(user, out var accessExpiresAt);
        return new AuthResponse(
            accessToken,
            accessExpiresAt,
            rawRefreshToken,
            refreshTokenEntity.ExpiresAt,
            MapUser(user));
    }

    public async Task<AuthResponse> RefreshAsync(
        RefreshTokenRequest request,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        var tokenHash = jwtTokenService.HashToken(request.RefreshToken);
        var now = DateTimeOffset.UtcNow;

        var existingToken = await dbContext.RefreshTokens
            .Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

        if (existingToken is null)
        {
            throw new UnauthorizedException("Invalid refresh token.", "invalid_refresh_token");
        }

        // Reuse Detection: a revoked refresh token was replayed -> revoke entire token family.
        if (existingToken.RevokedAt is not null)
        {
            var familyTokens = await dbContext.RefreshTokens
                .Where(rt => rt.TokenFamilyId == existingToken.TokenFamilyId && rt.RevokedAt == null)
                .ToListAsync(cancellationToken);

            foreach (var familyToken in familyTokens)
            {
                familyToken.RevokedAt = now;
            }

            if (familyTokens.Count > 0)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            logger.LogWarning(
                "Refresh token reuse detected for UserId={UserId}, TokenFamilyId={FamilyId}. Revoked {Count} active token(s).",
                existingToken.UserId,
                existingToken.TokenFamilyId,
                familyTokens.Count);

            throw new UnauthorizedException(
                "Refresh token reuse detected. All sessions in this token family have been revoked.",
                "token_reuse_detected");
        }

        if (existingToken.ExpiresAt <= now)
        {
            existingToken.RevokedAt = now;
            await dbContext.SaveChangesAsync(cancellationToken);
            throw new UnauthorizedException("Refresh token has expired.", "refresh_token_expired");
        }

        if (!existingToken.User.IsActive)
        {
            throw new ForbiddenException("This account has been deactivated.", "account_inactive");
        }

        // Rotate token inside the same token family
        var (newRawToken, newTokenEntity) = CreateRefreshTokenEntity(
            existingToken.UserId,
            tokenFamilyId: existingToken.TokenFamilyId,
            ipAddress,
            userAgent);

        existingToken.RevokedAt = now;
        existingToken.ReplacedByTokenId = newTokenEntity.Id;

        dbContext.RefreshTokens.Add(newTokenEntity);
        await dbContext.SaveChangesAsync(cancellationToken);

        var accessToken = jwtTokenService.GenerateAccessToken(existingToken.User, out var accessExpiresAt);
        return new AuthResponse(
            accessToken,
            accessExpiresAt,
            newRawToken,
            newTokenEntity.ExpiresAt,
            MapUser(existingToken.User));
    }

    public async Task LogoutAsync(
        Guid userId,
        LogoutRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        if (!string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            var tokenHash = jwtTokenService.HashToken(request.RefreshToken);
            var token = await dbContext.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash && rt.UserId == userId, cancellationToken);

            if (token is not null)
            {
                var familyTokens = await dbContext.RefreshTokens
                    .Where(rt => rt.TokenFamilyId == token.TokenFamilyId && rt.RevokedAt == null)
                    .ToListAsync(cancellationToken);

                foreach (var familyToken in familyTokens)
                {
                    familyToken.RevokedAt = now;
                }

                await dbContext.SaveChangesAsync(cancellationToken);
                return;
            }
        }

        var activeUserTokens = await dbContext.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var activeToken in activeUserTokens)
        {
            activeToken.RevokedAt = now;
        }

        if (activeUserTokens.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<UserDto> GetMeAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await dbContext.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException("User not found.", "user_not_found");

        return MapUser(user);
    }

    private (string RawToken, RefreshToken Entity) CreateRefreshTokenEntity(
        Guid userId,
        Guid tokenFamilyId,
        string? ipAddress,
        string? userAgent)
    {
        var now = DateTimeOffset.UtcNow;
        var rawToken = jwtTokenService.GenerateRefreshToken();
        var entity = new RefreshToken
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            TokenHash = jwtTokenService.HashToken(rawToken),
            TokenFamilyId = tokenFamilyId,
            CreatedAt = now,
            ExpiresAt = now.Add(jwtTokenService.RefreshTokenLifetime),
            CreatedByIp = Truncate(ipAddress, 45),
            UserAgent = Truncate(userAgent, 512)
        };

        return (rawToken, entity);
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    private static UserDto MapUser(User user) =>
        new(
            user.Id,
            user.Email,
            user.FullName,
            user.Phone,
            user.Role == UserRole.Admin ? "admin" : "customer",
            user.CreatedAt);
}
