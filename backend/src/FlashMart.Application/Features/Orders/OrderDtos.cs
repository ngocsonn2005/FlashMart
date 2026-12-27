using System.Text.Json;

namespace FlashMart.Application.Features.Orders;

public sealed record ShippingAddressDto(
    string RecipientName,
    string Phone,
    string Street,
    string Ward,
    string District,
    string City);

public sealed record CreateOrderItemRequest(
    Guid SkuId,
    int Quantity);

public sealed record CreateOrderRequest(
    IReadOnlyList<CreateOrderItemRequest> Items,
    ShippingAddressDto ShippingAddress,
    string? IdempotencyKey = null);

public sealed record CancelOrderRequest(
    string? Reason = null);

public sealed record OrderItemDto(
    Guid Id,
    Guid SkuId,
    Guid? FlashSaleItemId,
    string ProductNameSnapshot,
    string SkuCodeSnapshot,
    Dictionary<string, JsonElement> AttributesSnapshot,
    decimal UnitPrice,
    decimal OriginalUnitPrice,
    int Quantity,
    decimal LineTotal);

public sealed record OrderPaymentSummaryDto(
    Guid Id,
    string Provider,
    string? ProviderTransactionId,
    decimal Amount,
    string Currency,
    string Status,
    DateTimeOffset? ProcessedAt,
    DateTimeOffset CreatedAt);

public sealed record OrderDto(
    Guid Id,
    string OrderNumber,
    Guid UserId,
    string Status,
    decimal TotalAmount,
    string Currency,
    string IdempotencyKey,
    ShippingAddressDto? ShippingAddress,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? PaidAt,
    DateTimeOffset? CancelledAt,
    string? CancelReason,
    int Version,
    DateTimeOffset CreatedAt,
    IReadOnlyList<OrderItemDto> Items,
    IReadOnlyList<OrderPaymentSummaryDto> Payments);

public sealed record CreateOrderResult(
    OrderDto Order,
    bool IsIdempotentReplay);
