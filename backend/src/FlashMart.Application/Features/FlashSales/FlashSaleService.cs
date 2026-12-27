using System.Text.Json;
using FlashMart.Application.Contracts;
using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using FlashMart.Domain.Exceptions;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FlashMart.Application.Features.FlashSales;

public interface IFlashSaleService
{
    Task<FlashSaleDto> CreateFlashSaleAsync(
        CreateFlashSaleRequest request,
        CancellationToken cancellationToken = default);

    Task<WarmupFlashSaleResponse> WarmupFlashSaleAsync(
        Guid flashSaleId,
        WarmupFlashSaleRequest? request,
        CancellationToken cancellationToken = default);

    Task<ActiveFlashSalesResponse> GetActiveFlashSalesAsync(
        CancellationToken cancellationToken = default);

    Task<FlashSaleReservationAcceptedResponse> ReserveItemAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        string? headerIdempotencyKey,
        ReserveFlashSaleRequest request,
        CancellationToken cancellationToken = default);
}

public sealed class FlashSaleService(
    IAppDbContext dbContext,
    IRedisStockService redisStockService,
    IBus bus,
    ILogger<FlashSaleService> logger) : IFlashSaleService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<FlashSaleDto> CreateFlashSaleAsync(
        CreateFlashSaleRequest request,
        CancellationToken cancellationToken = default)
    {
        var skuIds = request.Items.Select(i => i.SkuId).ToList();
        var skus = await dbContext.ProductSkus
            .AsNoTracking()
            .Include(s => s.Product)
            .Where(s => skuIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, cancellationToken);

        var flashSale = new FlashSale
        {
            Id = Guid.CreateVersion7(),
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            StartsAt = request.StartsAt.ToUniversalTime(),
            EndsAt = request.EndsAt.ToUniversalTime(),
            Status = FlashSaleStatus.Scheduled
        };

        foreach (var itemReq in request.Items)
        {
            if (!skus.TryGetValue(itemReq.SkuId, out var sku) || !sku.IsActive || sku.Product.Status != ProductStatus.Active)
            {
                throw new NotFoundException($"SKU '{itemReq.SkuId}' was not found or is inactive.", "sku_not_found");
            }

            if (itemReq.SaleStock > sku.AvailableQuantity)
            {
                throw new BadRequestException(
                    $"Sale stock ({itemReq.SaleStock}) for SKU '{sku.SkuCode}' exceeds available stock ({sku.AvailableQuantity}).",
                    "sale_stock_exceeds_inventory");
            }

            flashSale.Items.Add(new FlashSaleItem
            {
                Id = Guid.CreateVersion7(),
                FlashSaleId = flashSale.Id,
                SkuId = sku.Id,
                FlashPrice = itemReq.FlashPrice,
                SaleStock = itemReq.SaleStock,
                SoldCount = 0,
                PerUserLimit = itemReq.PerUserLimit
            });
        }

        dbContext.FlashSales.Add(flashSale);
        await dbContext.SaveChangesAsync(cancellationToken);

        var loaded = await dbContext.FlashSales
            .AsNoTracking()
            .Include(fs => fs.Items)
                .ThenInclude(i => i.Sku)
                    .ThenInclude(s => s.Product)
            .FirstAsync(fs => fs.Id == flashSale.Id, cancellationToken);

        return MapFlashSale(loaded, new Dictionary<Guid, int>());
    }

    public async Task<WarmupFlashSaleResponse> WarmupFlashSaleAsync(
        Guid flashSaleId,
        WarmupFlashSaleRequest? request,
        CancellationToken cancellationToken = default)
    {
        var flashSale = await dbContext.FlashSales
            .Include(fs => fs.Items)
                .ThenInclude(i => i.Sku)
            .FirstOrDefaultAsync(fs => fs.Id == flashSaleId, cancellationToken)
            ?? throw new NotFoundException($"Flash sale '{flashSaleId}' was not found.", "flash_sale_not_found");

        if (flashSale.Status is FlashSaleStatus.Ended or FlashSaleStatus.Cancelled)
        {
            throw new ConflictException(
                $"Cannot warmup flash sale in status '{flashSale.Status}'.",
                "flash_sale_closed");
        }

        var now = DateTimeOffset.UtcNow;
        if (flashSale.EndsAt <= now)
        {
            throw new ConflictException("Flash sale has already ended.", "flash_sale_ended");
        }

        var activateNow = request?.ActivateNow ?? false;
        if (activateNow && flashSale.StartsAt > now)
        {
            flashSale.StartsAt = now;
        }

        flashSale.Status = now >= flashSale.StartsAt
            ? FlashSaleStatus.Active
            : FlashSaleStatus.Scheduled;

        var ttl = (flashSale.EndsAt - now) + TimeSpan.FromHours(1);
        var warmedItems = new List<WarmupItemResult>(flashSale.Items.Count);

        foreach (var item in flashSale.Items)
        {
            var remainingCampaignQuota = Math.Max(0, item.SaleStock - item.SoldCount);
            var effectiveWarmupStock = Math.Min(remainingCampaignQuota, Math.Max(0, item.Sku.AvailableQuantity));

            var meta = new FlashSaleItemWarmupMeta(
                flashSale.Id,
                item.Id,
                item.SkuId,
                item.FlashPrice,
                item.PerUserLimit,
                flashSale.StartsAt,
                flashSale.EndsAt);

            await redisStockService.WarmupFlashSaleItemAsync(meta, effectiveWarmupStock, ttl, cancellationToken);

            warmedItems.Add(new WarmupItemResult(item.Id, item.SkuId, effectiveWarmupStock, item.PerUserLimit));
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Warmed up FlashSaleId={FlashSaleId} ({ItemCount} items) to Redis with TTL={TtlMinutes:F1}m. Status={Status}.",
            flashSale.Id,
            warmedItems.Count,
            ttl.TotalMinutes,
            flashSale.Status);

        return new WarmupFlashSaleResponse(
            flashSale.Id,
            ToDbStatus(flashSale.Status),
            flashSale.StartsAt,
            flashSale.EndsAt,
            warmedItems.Count,
            warmedItems);
    }

    public async Task<ActiveFlashSalesResponse> GetActiveFlashSalesAsync(
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        var campaigns = await dbContext.FlashSales
            .AsNoTracking()
            .Where(fs => (fs.Status == FlashSaleStatus.Active || fs.Status == FlashSaleStatus.Scheduled)
                      && fs.EndsAt > now)
            .OrderBy(fs => fs.StartsAt)
            .Include(fs => fs.Items)
                .ThenInclude(i => i.Sku)
                    .ThenInclude(s => s.Product)
            .ToListAsync(cancellationToken);

        var keyPairs = campaigns
            .SelectMany(fs => fs.Items.Select(i => (fs.Id, i.Id)))
            .ToList();

        var redisStocks = await redisStockService.GetFlashSaleStocksAsync(keyPairs, cancellationToken);

        var dtos = campaigns
            .Select(fs => MapFlashSale(fs, redisStocks))
            .ToList();

        return new ActiveFlashSalesResponse(now, dtos);
    }

    public async Task<FlashSaleReservationAcceptedResponse> ReserveItemAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        string? headerIdempotencyKey,
        ReserveFlashSaleRequest request,
        CancellationToken cancellationToken = default)
    {
        var idempotencyKey = !string.IsNullOrWhiteSpace(headerIdempotencyKey)
            ? headerIdempotencyKey.Trim()
            : request.IdempotencyKey?.Trim();

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            throw new BadRequestException(
                "Idempotency-Key header (or idempotencyKey body field) is required.",
                "idempotency_key_required");
        }

        if (idempotencyKey.Length > 128)
        {
            throw new BadRequestException(
                "Idempotency-Key cannot exceed 128 characters.",
                "invalid_idempotency_key");
        }

        // Read metadata from Redis (hot path avoids PostgreSQL entirely)
        var meta = await redisStockService.GetFlashSaleItemMetaAsync(flashSaleId, flashSaleItemId, cancellationToken);
        if (meta is null)
        {
            var dbItem = await dbContext.FlashSaleItems
                .AsNoTracking()
                .Include(i => i.FlashSale)
                .FirstOrDefaultAsync(
                    i => i.Id == flashSaleItemId && i.FlashSaleId == flashSaleId,
                    cancellationToken)
                ?? throw new NotFoundException("Flash sale item was not found.", "flash_sale_item_not_found");

            if (dbItem.FlashSale.Status is FlashSaleStatus.Ended or FlashSaleStatus.Cancelled)
            {
                throw new ConflictException("Flash sale campaign is closed.", "flash_sale_closed");
            }

            throw new ConflictException(
                "Flash sale item has not been warmed up yet.",
                "flash_sale_not_warmed_up");
        }

        var now = DateTimeOffset.UtcNow;
        if (now < meta.StartsAt)
        {
            throw new ConflictException("Flash sale has not started yet.", "flash_sale_not_started");
        }

        if (now >= meta.EndsAt)
        {
            throw new ConflictException("Flash sale has already ended.", "flash_sale_ended");
        }

        var userQuotaTtl = (meta.EndsAt - now) + TimeSpan.FromHours(2);

        // Execute atomic Redis Lua reservation script
        var luaResult = await redisStockService.ReserveFlashSaleAsync(
            flashSaleId,
            flashSaleItemId,
            userId,
            idempotencyKey,
            request.Quantity,
            meta.PerUserLimit,
            userQuotaTtl,
            cancellationToken);

        switch (luaResult.Status)
        {
            case FlashSaleReserveStatus.NotWarmedUp:
                throw new ConflictException("Flash sale item is not active or not warmed up.", "flash_sale_not_warmed_up");

            case FlashSaleReserveStatus.UserLimitExceeded:
                throw new ConflictException(
                    $"Per-user purchase limit ({meta.PerUserLimit}) exceeded for this flash sale item.",
                    "flash_sale_user_limit_exceeded");

            case FlashSaleReserveStatus.SoldOut:
                throw new ConflictException(
                    "Flash sale item is sold out or does not have enough remaining stock.",
                    "flash_sale_sold_out");

            case FlashSaleReserveStatus.AlreadyReservedIdempotent:
                var existingOrderId = await dbContext.Orders
                    .AsNoTracking()
                    .Where(o => o.UserId == userId && o.IdempotencyKey == idempotencyKey)
                    .Select(o => (Guid?)o.Id)
                    .FirstOrDefaultAsync(cancellationToken);

                var replayId = existingOrderId ?? Guid.Empty;
                return new FlashSaleReservationAcceptedResponse(
                    replayId,
                    flashSaleId,
                    flashSaleItemId,
                    idempotencyKey,
                    existingOrderId.HasValue ? "order_created" : "queued",
                    request.Quantity,
                    luaResult.RemainingStock,
                    AlreadyReserved: true,
                    CheckOrderUrl: existingOrderId.HasValue
                        ? $"/api/v1/orders/{existingOrderId.Value}"
                        : $"/api/v1/orders/by-idempotency/{Uri.EscapeDataString(idempotencyKey)}");

            case FlashSaleReserveStatus.Reserved:
                break;

            default:
                throw new InvalidOperationException($"Unhandled Lua reserve status: {luaResult.Status}");
        }

        var reservationId = Guid.CreateVersion7();

        try
        {
            // Publish directly to RabbitMQ via IBus (zero DB roundtrip on HTTP hot path)
            await bus.Publish(new FlashSaleReservedEvent(
                reservationId,
                flashSaleId,
                flashSaleItemId,
                meta.SkuId,
                userId,
                request.Quantity,
                meta.FlashPrice,
                idempotencyKey,
                request.ShippingAddress,
                now), cancellationToken);
        }
        catch (Exception ex)
        {
            // Compensate Redis immediately so no stock or user quota leaks if RabbitMQ is unreachable
            logger.LogError(
                ex,
                "Failed to publish FlashSaleReservedEvent for ReservationId={ReservationId}. Executing Redis compensation.",
                reservationId);

            await redisStockService.ReleaseFlashSaleAsync(
                flashSaleId,
                flashSaleItemId,
                userId,
                request.Quantity,
                idempotencyKeyToClear: idempotencyKey,
                CancellationToken.None);

            throw;
        }

        return new FlashSaleReservationAcceptedResponse(
            reservationId,
            flashSaleId,
            flashSaleItemId,
            idempotencyKey,
            Status: "queued",
            request.Quantity,
            luaResult.RemainingStock,
            AlreadyReserved: false,
            CheckOrderUrl: $"/api/v1/orders/{reservationId}");
    }

    private static FlashSaleDto MapFlashSale(
        FlashSale flashSale,
        IReadOnlyDictionary<Guid, int> redisStocks) =>
        new(
            flashSale.Id,
            flashSale.Name,
            flashSale.Description,
            flashSale.StartsAt,
            flashSale.EndsAt,
            ToDbStatus(flashSale.Status),
            flashSale.Items
                .OrderBy(i => i.FlashPrice)
                .Select(i =>
                {
                    var isWarmedUp = redisStocks.TryGetValue(i.Id, out var liveStock);
                    var remaining = isWarmedUp ? liveStock : Math.Max(0, i.SaleStock - i.SoldCount);
                    return new FlashSaleItemDto(
                        i.Id,
                        i.FlashSaleId,
                        i.SkuId,
                        i.Sku.ProductId,
                        i.Sku.Product.Name,
                        i.Sku.Product.Slug,
                        i.Sku.Product.ThumbnailUrl,
                        i.Sku.SkuCode,
                        DeserializeAttributes(i.Sku.Attributes),
                        i.Sku.OriginalPrice ?? i.Sku.Price,
                        i.FlashPrice,
                        i.SaleStock,
                        i.SoldCount,
                        remaining,
                        i.PerUserLimit,
                        isWarmedUp);
                })
                .ToList());

    private static Dictionary<string, JsonElement> DeserializeAttributes(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return [];
        }

        return JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json, JsonOptions) ?? [];
    }

    private static string ToDbStatus(FlashSaleStatus status) => status switch
    {
        FlashSaleStatus.Draft => "draft",
        FlashSaleStatus.Scheduled => "scheduled",
        FlashSaleStatus.Active => "active",
        FlashSaleStatus.Ended => "ended",
        FlashSaleStatus.Cancelled => "cancelled",
        _ => "scheduled"
    };
}
