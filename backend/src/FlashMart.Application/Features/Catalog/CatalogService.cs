using System.Text.Json;
using System.Text.RegularExpressions;
using FlashMart.Application.Common;
using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace FlashMart.Application.Features.Catalog;

public interface ICatalogService
{
    Task<PagedResult<ProductSummaryDto>> GetProductsAsync(
        ProductListQuery query,
        CancellationToken cancellationToken = default);

    Task<ProductDetailResult> GetProductBySlugAsync(
        string slug,
        CancellationToken cancellationToken = default);

    Task<ProductDetailDto> CreateProductAsync(
        CreateProductRequest request,
        CancellationToken cancellationToken = default);

    Task<ProductDetailDto> UpdateProductAsync(
        Guid productId,
        UpdateProductRequest request,
        CancellationToken cancellationToken = default);

    Task ArchiveProductAsync(
        Guid productId,
        CancellationToken cancellationToken = default);

    Task<ProductSkuDto> CreateSkuAsync(
        Guid productId,
        CreateSkuRequest request,
        CancellationToken cancellationToken = default);

    Task<ProductSkuDto> UpdateSkuAsync(
        Guid skuId,
        UpdateSkuRequest request,
        CancellationToken cancellationToken = default);
}

public sealed partial class CatalogService(
    IAppDbContext dbContext,
    ICacheService cacheService) : ICatalogService
{
    private static readonly TimeSpan ProductCacheTtl = TimeSpan.FromMinutes(5);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<PagedResult<ProductSummaryDto>> GetProductsAsync(
        ProductListQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var productsQuery = dbContext.Products
            .AsNoTracking()
            .Where(p => p.Status == ProductStatus.Active);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim().ToLowerInvariant();
            productsQuery = productsQuery.Where(p =>
                p.Name.ToLower().Contains(search) ||
                (p.Brand != null && p.Brand.ToLower().Contains(search)));
        }

        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            var category = query.Category.Trim().ToLowerInvariant();
            productsQuery = productsQuery.Where(p => p.Category.ToLower() == category);
        }

        var totalCount = await productsQuery.CountAsync(cancellationToken);

        var projected = productsQuery.Select(p => new
        {
            p.Id,
            p.Name,
            p.Slug,
            p.Category,
            p.Brand,
            p.ThumbnailUrl,
            p.Status,
            p.CreatedAt,
            MinPrice = p.Skus.Where(s => s.IsActive).Min(s => (decimal?)s.Price) ?? 0m,
            MaxPrice = p.Skus.Where(s => s.IsActive).Max(s => (decimal?)s.Price) ?? 0m,
            TotalAvailableStock = p.Skus
                .Where(s => s.IsActive)
                .Sum(s => (int?)(s.StockQuantity - s.ReservedQuantity)) ?? 0
        });

        var sorted = (query.SortBy ?? "newest").Trim().ToLowerInvariant() switch
        {
            "price_asc" => projected.OrderBy(p => p.MinPrice).ThenByDescending(p => p.CreatedAt),
            "price_desc" => projected.OrderByDescending(p => p.MaxPrice).ThenByDescending(p => p.CreatedAt),
            "name_asc" => projected.OrderBy(p => p.Name),
            _ => projected.OrderByDescending(p => p.CreatedAt)
        };

        var rows = await sorted
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows
            .Select(r => new ProductSummaryDto(
                r.Id,
                r.Name,
                r.Slug,
                r.Category,
                r.Brand,
                r.ThumbnailUrl,
                ToDbStatus(r.Status),
                r.MinPrice,
                r.MaxPrice,
                r.TotalAvailableStock,
                r.CreatedAt))
            .ToList();

        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);
        return new PagedResult<ProductSummaryDto>(items, page, pageSize, totalCount, totalPages);
    }

    public async Task<ProductDetailResult> GetProductBySlugAsync(
        string slug,
        CancellationToken cancellationToken = default)
    {
        var normalizedSlug = slug.Trim().ToLowerInvariant();
        var cacheKey = GetProductCacheKey(normalizedSlug);

        var cached = await cacheService.GetAsync<ProductDetailDto>(cacheKey, cancellationToken);
        if (cached is not null)
        {
            return new ProductDetailResult(cached, CacheHit: true);
        }

        var product = await dbContext.Products
            .AsNoTracking()
            .Include(p => p.Skus.Where(s => s.IsActive).OrderBy(s => s.Price))
            .FirstOrDefaultAsync(
                p => p.Slug == normalizedSlug && p.Status == ProductStatus.Active,
                cancellationToken)
            ?? throw new NotFoundException($"Product '{slug}' was not found.", "product_not_found");

        var dto = MapProductDetail(product);
        await cacheService.SetAsync(cacheKey, dto, ProductCacheTtl, cancellationToken);

        return new ProductDetailResult(dto, CacheHit: false);
    }

    public async Task<ProductDetailDto> CreateProductAsync(
        CreateProductRequest request,
        CancellationToken cancellationToken = default)
    {
        var slug = string.IsNullOrWhiteSpace(request.Slug)
            ? Slugify(request.Name)
            : request.Slug.Trim().ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(slug))
        {
            throw new BadRequestException("Unable to derive a valid slug from product name.", "invalid_slug");
        }

        var slugExists = await dbContext.Products.AnyAsync(p => p.Slug == slug, cancellationToken);
        if (slugExists)
        {
            throw new ConflictException($"Product slug '{slug}' already exists.", "slug_already_exists");
        }

        var product = new Product
        {
            Name = request.Name.Trim(),
            Slug = slug,
            Description = request.Description?.Trim(),
            Category = request.Category.Trim(),
            Brand = request.Brand?.Trim(),
            ThumbnailUrl = request.ThumbnailUrl?.Trim(),
            Status = request.Status
        };

        if (request.Skus is { Count: > 0 })
        {
            var skuCodes = request.Skus.Select(s => s.SkuCode.Trim().ToUpperInvariant()).ToList();
            if (skuCodes.Distinct(StringComparer.OrdinalIgnoreCase).Count() != skuCodes.Count)
            {
                throw new BadRequestException("Duplicate SKU codes provided in request.", "duplicate_sku_code");
            }

            var existingCodes = await dbContext.ProductSkus
                .Where(s => skuCodes.Contains(s.SkuCode))
                .Select(s => s.SkuCode)
                .ToListAsync(cancellationToken);

            if (existingCodes.Count > 0)
            {
                throw new ConflictException(
                    $"SKU code(s) already exist: {string.Join(", ", existingCodes)}.",
                    "sku_already_exists");
            }

            foreach (var skuReq in request.Skus)
            {
                product.Skus.Add(new ProductSku
                {
                    ProductId = product.Id,
                    SkuCode = skuReq.SkuCode.Trim().ToUpperInvariant(),
                    Attributes = SerializeAttributes(skuReq.Attributes),
                    Price = skuReq.Price,
                    OriginalPrice = skuReq.OriginalPrice,
                    StockQuantity = skuReq.StockQuantity,
                    ReservedQuantity = 0,
                    IsActive = skuReq.IsActive
                });
            }
        }

        dbContext.Products.Add(product);
        await dbContext.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveAsync(GetProductCacheKey(product.Slug), cancellationToken);
        return MapProductDetail(product);
    }

    public async Task<ProductDetailDto> UpdateProductAsync(
        Guid productId,
        UpdateProductRequest request,
        CancellationToken cancellationToken = default)
    {
        var product = await dbContext.Products
            .Include(p => p.Skus.OrderBy(s => s.Price))
            .FirstOrDefaultAsync(p => p.Id == productId, cancellationToken)
            ?? throw new NotFoundException($"Product '{productId}' was not found.", "product_not_found");

        var oldSlug = product.Slug;
        var newSlug = string.IsNullOrWhiteSpace(request.Slug)
            ? oldSlug
            : request.Slug.Trim().ToLowerInvariant();

        if (!string.Equals(oldSlug, newSlug, StringComparison.Ordinal))
        {
            var slugExists = await dbContext.Products
                .AnyAsync(p => p.Slug == newSlug && p.Id != productId, cancellationToken);
            if (slugExists)
            {
                throw new ConflictException($"Product slug '{newSlug}' already exists.", "slug_already_exists");
            }
        }

        product.Name = request.Name.Trim();
        product.Slug = newSlug;
        product.Description = request.Description?.Trim();
        product.Category = request.Category.Trim();
        product.Brand = request.Brand?.Trim();
        product.ThumbnailUrl = request.ThumbnailUrl?.Trim();
        product.Status = request.Status;

        await dbContext.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveAsync(GetProductCacheKey(oldSlug), cancellationToken);
        if (!string.Equals(oldSlug, newSlug, StringComparison.Ordinal))
        {
            await cacheService.RemoveAsync(GetProductCacheKey(newSlug), cancellationToken);
        }

        return MapProductDetail(product);
    }

    public async Task ArchiveProductAsync(
        Guid productId,
        CancellationToken cancellationToken = default)
    {
        var product = await dbContext.Products
            .FirstOrDefaultAsync(p => p.Id == productId, cancellationToken)
            ?? throw new NotFoundException($"Product '{productId}' was not found.", "product_not_found");

        product.Status = ProductStatus.Archived;
        await dbContext.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveAsync(GetProductCacheKey(product.Slug), cancellationToken);
    }

    public async Task<ProductSkuDto> CreateSkuAsync(
        Guid productId,
        CreateSkuRequest request,
        CancellationToken cancellationToken = default)
    {
        var product = await dbContext.Products
            .FirstOrDefaultAsync(p => p.Id == productId, cancellationToken)
            ?? throw new NotFoundException($"Product '{productId}' was not found.", "product_not_found");

        var normalizedCode = request.SkuCode.Trim().ToUpperInvariant();
        var skuExists = await dbContext.ProductSkus
            .AnyAsync(s => s.SkuCode == normalizedCode, cancellationToken);

        if (skuExists)
        {
            throw new ConflictException($"SKU code '{normalizedCode}' already exists.", "sku_already_exists");
        }

        var sku = new ProductSku
        {
            ProductId = productId,
            SkuCode = normalizedCode,
            Attributes = SerializeAttributes(request.Attributes),
            Price = request.Price,
            OriginalPrice = request.OriginalPrice,
            StockQuantity = request.StockQuantity,
            ReservedQuantity = 0,
            IsActive = request.IsActive
        };

        dbContext.ProductSkus.Add(sku);
        await dbContext.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveAsync(GetProductCacheKey(product.Slug), cancellationToken);
        return MapSku(sku);
    }

    public async Task<ProductSkuDto> UpdateSkuAsync(
        Guid skuId,
        UpdateSkuRequest request,
        CancellationToken cancellationToken = default)
    {
        var sku = await dbContext.ProductSkus
            .Include(s => s.Product)
            .FirstOrDefaultAsync(s => s.Id == skuId, cancellationToken)
            ?? throw new NotFoundException($"SKU '{skuId}' was not found.", "sku_not_found");

        if (request.ExpectedVersion.HasValue && sku.Version != request.ExpectedVersion.Value)
        {
            throw new ConflictException(
                $"SKU version mismatch. Expected {request.ExpectedVersion.Value}, current is {sku.Version}.",
                "concurrency_conflict");
        }

        if (request.SkuCode is not null)
        {
            var normalizedCode = request.SkuCode.Trim().ToUpperInvariant();
            if (!string.Equals(sku.SkuCode, normalizedCode, StringComparison.Ordinal))
            {
                var duplicate = await dbContext.ProductSkus
                    .AnyAsync(s => s.SkuCode == normalizedCode && s.Id != skuId, cancellationToken);
                if (duplicate)
                {
                    throw new ConflictException($"SKU code '{normalizedCode}' already exists.", "sku_already_exists");
                }

                sku.SkuCode = normalizedCode;
            }
        }

        if (request.Attributes is not null)
        {
            sku.Attributes = SerializeAttributes(request.Attributes);
        }

        var targetPrice = request.Price ?? sku.Price;
        var targetOriginalPrice = request.OriginalPrice ?? sku.OriginalPrice;

        if (targetOriginalPrice.HasValue && targetOriginalPrice.Value < targetPrice)
        {
            throw new BadRequestException(
                "Original price must be greater than or equal to price.",
                "invalid_original_price");
        }

        if (request.StockQuantity.HasValue)
        {
            if (request.StockQuantity.Value < sku.ReservedQuantity)
            {
                throw new BadRequestException(
                    $"Stock quantity ({request.StockQuantity.Value}) cannot be less than reserved quantity ({sku.ReservedQuantity}).",
                    "stock_below_reserved");
            }

            sku.StockQuantity = request.StockQuantity.Value;
        }

        sku.Price = targetPrice;
        sku.OriginalPrice = targetOriginalPrice;

        if (request.IsActive.HasValue)
        {
            sku.IsActive = request.IsActive.Value;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        await cacheService.RemoveAsync(GetProductCacheKey(sku.Product.Slug), cancellationToken);
        return MapSku(sku);
    }

    public static string GetProductCacheKey(string slug) => $"catalog:product:{slug}";

    private static ProductDetailDto MapProductDetail(Product product) =>
        new(
            product.Id,
            product.Name,
            product.Slug,
            product.Description,
            product.Category,
            product.Brand,
            product.ThumbnailUrl,
            ToDbStatus(product.Status),
            product.CreatedAt,
            product.UpdatedAt,
            product.Skus.Select(MapSku).ToList());

    private static ProductSkuDto MapSku(ProductSku sku) =>
        new(
            sku.Id,
            sku.ProductId,
            sku.SkuCode,
            DeserializeAttributes(sku.Attributes),
            sku.Price,
            sku.OriginalPrice,
            sku.StockQuantity,
            sku.ReservedQuantity,
            sku.AvailableQuantity,
            sku.Version,
            sku.IsActive);

    private static string SerializeAttributes(Dictionary<string, object?>? attributes) =>
        attributes is null || attributes.Count == 0
            ? "{}"
            : JsonSerializer.Serialize(attributes, JsonOptions);

    private static Dictionary<string, JsonElement> DeserializeAttributes(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return [];
        }

        return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json, JsonOptions) ?? [];
    }

    private static string ToDbStatus(ProductStatus status) => status switch
    {
        ProductStatus.Draft => "draft",
        ProductStatus.Active => "active",
        ProductStatus.Archived => "archived",
        _ => "active"
    };

    private static string Slugify(string input)
    {
        var lower = input.Trim().ToLowerInvariant();
        var cleaned = NonAlphaNumericRegex().Replace(lower, "-");
        return MultiDashRegex().Replace(cleaned, "-").Trim('-');
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphaNumericRegex();

    [GeneratedRegex("-{2,}")]
    private static partial Regex MultiDashRegex();
}
