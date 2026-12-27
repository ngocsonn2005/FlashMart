namespace FlashMart.Application.Contracts;

public sealed record OrderCreatedEvent(
    Guid OrderId,
    string OrderNumber,
    Guid UserId,
    decimal TotalAmount,
    DateTimeOffset ExpiresAt,
    DateTimeOffset OccurredAt);

public sealed record OrderPaidEvent(
    Guid OrderId,
    string OrderNumber,
    Guid UserId,
    Guid PaymentId,
    string ProviderTransactionId,
    decimal Amount,
    DateTimeOffset PaidAt);

public sealed record OrderCancelledEvent(
    Guid OrderId,
    Guid UserId,
    string? Reason,
    IReadOnlyList<ReleasedOrderItem> ReleasedItems,
    DateTimeOffset OccurredAt);

public sealed record OrderExpiredEvent(
    Guid OrderId,
    Guid UserId,
    IReadOnlyList<ReleasedOrderItem> ReleasedItems,
    DateTimeOffset OccurredAt);

public sealed record ReleasedOrderItem(
    Guid SkuId,
    Guid? FlashSaleItemId,
    int Quantity);
