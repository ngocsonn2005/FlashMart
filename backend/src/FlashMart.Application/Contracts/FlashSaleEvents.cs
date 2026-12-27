using FlashMart.Application.Features.Orders;

namespace FlashMart.Application.Contracts;

public sealed record FlashSaleReservedEvent(
    Guid ReservationId,
    Guid FlashSaleId,
    Guid FlashSaleItemId,
    Guid SkuId,
    Guid UserId,
    int Quantity,
    decimal FlashPrice,
    string IdempotencyKey,
    ShippingAddressDto ShippingAddress,
    DateTimeOffset ReservedAt);
