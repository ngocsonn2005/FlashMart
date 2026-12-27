using System.IdentityModel.Tokens.Jwt;
using FlashMart.Application.Features.Auth;
using FlashMart.Application.Features.Catalog;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Infrastructure.Auth;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Xunit;

namespace FlashMart.UnitTests;

public class AuthAndCatalogUnitTests
{
    [Fact]
    public void JwtTokenService_ShouldIncludeSubEmailAndRoleClaims()
    {
        var options = Options.Create(new JwtOptions
        {
            Issuer = "FlashMart.Api",
            Audience = "FlashMart.Web",
            SecretKey = "UnitTest_SecretKey_MustBeAtLeast32CharactersLong_2026!",
            AccessTokenMinutes = 15,
            RefreshTokenDays = 7
        });

        var svc = new JwtTokenService(options);
        var user = new User
        {
            Id = Guid.CreateVersion7(),
            Email = "admin@flashmart.dev",
            FullName = "FlashMart Admin",
            Role = UserRole.Admin
        };

        var token = svc.GenerateAccessToken(user, out var expiresAt);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);

        jwt.Claims.First(c => c.Type == "sub").Value.Should().Be(user.Id.ToString());
        jwt.Claims.First(c => c.Type == "email").Value.Should().Be("admin@flashmart.dev");
        jwt.Claims.First(c => c.Type == "role").Value.Should().Be("admin");
        expiresAt.Should().BeAfter(DateTimeOffset.UtcNow.AddMinutes(14));
    }

    [Fact]
    public void JwtTokenService_HashToken_ShouldBeDeterministic64HexChars()
    {
        var options = Options.Create(new JwtOptions
        {
            SecretKey = "UnitTest_SecretKey_MustBeAtLeast32CharactersLong_2026!"
        });
        var svc = new JwtTokenService(options);

        var raw = svc.GenerateRefreshToken();
        var hash1 = svc.HashToken(raw);
        var hash2 = svc.HashToken(raw);

        hash1.Should().Be(hash2);
        hash1.Length.Should().Be(64);
    }

    [Fact]
    public void PasswordHasherService_ShouldHashAndVerify()
    {
        var hasher = new PasswordHasherService();
        var user = new User { Email = "test@flashmart.dev" };

        var hash = hasher.HashPassword(user, "StrongPass@123");

        hash.Should().NotBe("StrongPass@123");
        hasher.VerifyPassword(user, hash, "StrongPass@123").Should().BeTrue();
        hasher.VerifyPassword(user, hash, "WrongPass@123").Should().BeFalse();
    }

    [Fact]
    public void RegisterValidator_ShouldRejectWeakPassword()
    {
        var validator = new RegisterRequestValidator();
        var result = validator.Validate(new RegisterRequest("a@b.com", "123", "Nguyen A", null));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Password");
    }

    [Fact]
    public void CreateSkuValidator_ShouldRejectOriginalPriceLowerThanPrice()
    {
        var validator = new CreateSkuRequestValidator();
        var result = validator.Validate(new CreateSkuRequest("SKU-1", null, 500m, 400m, 10));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "OriginalPrice");
    }
}
