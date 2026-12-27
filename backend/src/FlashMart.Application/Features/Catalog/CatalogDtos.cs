using System.Text.Json;
using FlashMart.Domain.Enums;

namespace FlashMart.Application.Features.Catalog;

public sealed record ProductListQuery(
    string? Search = null,
    string? Category = null,
    string? SortBy = "newest",
    int Page = 1,
    int PageSize = 12);

public sealed record ProductSummaryDto(
    Guid Id,
    string Name,
    string Slug,
    string Category,
    string? Brand,
    string? ThumbnailUrl,
    string Status,
    decimal MinPrice,
    decimal MaxPrice,
    int TotalAvailableStock,
    DateTimeOffset CreatedAt);

public sealed record ProductSkuDto(
    Guid Id,
    Guid ProductId,
    string SkuCode,
    Dictionary<string, JsonElement> Attributes,
    decimal Price,
    decimal? OriginalPrice,
    int StockQuantity,
    int ReservedQuantity,
    int AvailableQuantity,
    int Version,
    bool IsActive);

public sealed record ProductDetailDto(
    Guid Id,
    string Name,
    string Slug,
    string? Description,
    string Category,
    string? Brand,
    string? ThumbnailUrl,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<ProductSkuDto> Skus);

public sealed record ProductDetailResult(
    ProductDetailDto Product,
    bool CacheHit);

public sealed record CreateSkuRequest(
    string SkuCode,
    Dictionary<string, object?>? Attributes,
    decimal Price,
    decimal? OriginalPrice,
    int StockQuantity,
    bool IsActive = true);

public sealed record CreateProductRequest(
    string Name,
    string? Slug,
    string? Description,
    string Category,
    string? Brand,
    string? ThumbnailUrl,
    ProductStatus Status = ProductStatus.Active,
    IReadOnlyList<CreateSkuRequest>? Skus = null);

public sealed record UpdateProductRequest(
    string Name,
    string? Slug,
    string? Description,
    string Category,
    string? Brand,
    string? ThumbnailUrl,
    ProductStatus Status);

public sealed record UpdateSkuRequest(
    string? SkuCode,
    Dictionary<string, object?>? Attributes,
    decimal? Price,
    decimal? OriginalPrice,
    int? StockQuantity,
    bool? IsActive,
    int? ExpectedVersion);
