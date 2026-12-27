using System.Text.Json;
using FlashMart.Application.Features.Orders;

namespace FlashMart.Application.Features.FlashSales;

public sealed record CreateFlashSaleItemRequest(
    Guid SkuId,
    decimal FlashPrice,
    int SaleStock,
    int PerUserLimit = 1);

public sealed record CreateFlashSaleRequest(
    string Name,
    string? Description,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    IReadOnlyList<CreateFlashSaleItemRequest> Items);

public sealed record WarmupFlashSaleRequest(
    bool ActivateNow = false);

public sealed record ReserveFlashSaleRequest(
    int Quantity,
    ShippingAddressDto ShippingAddress,
    string? IdempotencyKey = null);

public sealed record FlashSaleItemDto(
    Guid Id,
    Guid FlashSaleId,
    Guid SkuId,
    Guid ProductId,
    string ProductName,
    string ProductSlug,
    string? ProductThumbnailUrl,
    string SkuCode,
    Dictionary<string, JsonElement> Attributes,
    decimal OriginalPrice,
    decimal FlashPrice,
    int SaleStock,
    int SoldCount,
    int RemainingStock,
    int PerUserLimit,
    bool IsWarmedUp);

public sealed record FlashSaleDto(
    Guid Id,
    string Name,
    string? Description,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string Status,
    IReadOnlyList<FlashSaleItemDto> Items);

public sealed record ActiveFlashSalesResponse(
    DateTimeOffset ServerTimeUtc,
    IReadOnlyList<FlashSaleDto> FlashSales);

public sealed record WarmupFlashSaleResponse(
    Guid FlashSaleId,
    string Status,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    int WarmedItemCount,
    IReadOnlyList<WarmupItemResult> Items);

public sealed record WarmupItemResult(
    Guid FlashSaleItemId,
    Guid SkuId,
    int WarmedStock,
    int PerUserLimit);

public sealed record FlashSaleReservationAcceptedResponse(
    Guid ReservationId,
    Guid FlashSaleId,
    Guid FlashSaleItemId,
    string IdempotencyKey,
    string Status,
    int Quantity,
    int RemainingStock,
    bool AlreadyReserved,
    string CheckOrderUrl);
