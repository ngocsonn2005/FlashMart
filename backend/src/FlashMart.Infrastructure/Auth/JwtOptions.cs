namespace FlashMart.Infrastructure.Auth;

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "FlashMart.Api";
    public string Audience { get; set; } = "FlashMart.Web";
    public string SecretKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}
