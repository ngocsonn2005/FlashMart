using System.Security.Cryptography;
using System.Text;
using FlashMart.Application.Common;
using FlashMart.Application.Interfaces;
using Microsoft.Extensions.Options;

namespace FlashMart.Infrastructure.Payments;

public sealed class HmacSignatureVerifier(IOptions<OrderPaymentOptions> options) : IHmacSignatureVerifier
{
    private readonly string _secret = options.Value.PaymentWebhookSecret;

    public string ComputeSignature(string rawPayload)
    {
        ArgumentNullException.ThrowIfNull(rawPayload);

        var keyBytes = Encoding.UTF8.GetBytes(_secret);
        var payloadBytes = Encoding.UTF8.GetBytes(rawPayload);
        var hash = HMACSHA256.HashData(keyBytes, payloadBytes);
        return Convert.ToHexStringLower(hash);
    }

    public bool Verify(string rawPayload, string? providedSignature)
    {
        if (string.IsNullOrWhiteSpace(providedSignature) || string.IsNullOrWhiteSpace(_secret))
        {
            return false;
        }

        var normalized = providedSignature.Trim();
        if (normalized.StartsWith("sha256=", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized["sha256=".Length..];
        }

        var expectedHex = ComputeSignature(rawPayload);
        var expectedBytes = Encoding.ASCII.GetBytes(expectedHex);
        var actualBytes = Encoding.ASCII.GetBytes(normalized.ToLowerInvariant());

        return expectedBytes.Length == actualBytes.Length
            && CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }
}
