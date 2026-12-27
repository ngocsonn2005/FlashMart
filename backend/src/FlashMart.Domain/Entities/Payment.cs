using FlashMart.Domain.Common;
using FlashMart.Domain.Enums;

namespace FlashMart.Domain.Entities;

public class Payment : AuditableEntity
{
    public Guid OrderId { get; set; }
    public string Provider { get; set; } = string.Empty;
    public string IdempotencyKey { get; set; } = string.Empty;
    public string? ProviderTransactionId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "VND";
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? RawWebhookPayload { get; set; }
    public DateTimeOffset? ProcessedAt { get; set; }

    public Order Order { get; set; } = null!;
}
