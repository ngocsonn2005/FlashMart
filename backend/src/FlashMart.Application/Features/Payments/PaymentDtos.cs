namespace FlashMart.Application.Features.Payments;

public sealed record CreatePaymentIntentRequest(
    string? Provider = "mock_pay",
    string? IdempotencyKey = null);

public sealed record PaymentIntentResponse(
    Guid PaymentId,
    Guid OrderId,
    string OrderNumber,
    string Provider,
    decimal Amount,
    string Currency,
    string Status,
    string IdempotencyKey,
    DateTimeOffset ExpiresAt,
    string MockCheckoutUrl,
    string SuggestedProviderTransactionId);

public sealed record PaymentWebhookPayload(
    string Provider,
    string ProviderTransactionId,
    Guid OrderId,
    Guid? PaymentId,
    string EventStatus,
    decimal Amount,
    string? Currency = "VND");

public sealed record WebhookProcessResponse(
    bool Processed,
    bool AlreadyProcessed,
    Guid OrderId,
    string ProviderTransactionId,
    string Status,
    string Message);
