using System.Security.Claims;
using FlashMart.Domain.Exceptions;

namespace FlashMart.Api.Security;

public static class AuthorizationPolicies
{
    public const string Customer = "CustomerPolicy";
    public const string Admin = "AdminPolicy";
}

public static class ClaimsPrincipalExtensions
{
    public static Guid GetRequiredUserId(this ClaimsPrincipal user)
    {
        var sub = user.FindFirstValue("sub") ?? user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(sub, out var userId))
        {
            throw new UnauthorizedException("Invalid or missing user identifier in token.");
        }

        return userId;
    }

    public static bool IsAdmin(this ClaimsPrincipal user) =>
        user.IsInRole("admin");
}
