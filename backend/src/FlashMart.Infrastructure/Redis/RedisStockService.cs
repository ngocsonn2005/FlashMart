using System.Reflection;
using System.Text.Json;
using FlashMart.Application.Interfaces;
using StackExchange.Redis;

namespace FlashMart.Infrastructure.Redis;

public static class FlashSaleRedisKeys
{
    public static string StockKey(Guid flashSaleId, Guid itemId) =>
        $"fs:{flashSaleId:N}:item:{itemId:N}:stock";

    public static string MetaKey(Guid flashSaleId, Guid itemId) =>
        $"fs:{flashSaleId:N}:item:{itemId:N}:meta";

    public static string UserBoughtKey(Guid flashSaleId, Guid itemId, Guid userId) =>
        $"fs:{flashSaleId:N}:item:{itemId:N}:user:{userId:N}";

    public static string IdempotencyKey(Guid flashSaleId, Guid itemId, Guid userId, string idempotencyKey) =>
        $"fs:{flashSaleId:N}:item:{itemId:N}:idem:{userId:N}:{idempotencyKey}";
}

public sealed class RedisStockService : IRedisStockService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly IConnectionMultiplexer _redis;
    private readonly string _reserveScript;
    private readonly string _releaseScript;

    public RedisStockService(IConnectionMultiplexer redis)
    {
        _redis = redis;
        _reserveScript = LoadEmbeddedScript("reserve_flash_sale.lua");
        _releaseScript = LoadEmbeddedScript("release_flash_sale.lua");
    }

    public async Task WarmupFlashSaleItemAsync(
        FlashSaleItemWarmupMeta meta,
        int availableStock,
        TimeSpan ttl,
        CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var effectiveTtl = ttl > TimeSpan.FromMinutes(1) ? ttl : TimeSpan.FromMinutes(5);

        var stockKey = FlashSaleRedisKeys.StockKey(meta.FlashSaleId, meta.FlashSaleItemId);
        var metaKey = FlashSaleRedisKeys.MetaKey(meta.FlashSaleId, meta.FlashSaleItemId);
        var metaJson = JsonSerializer.Serialize(meta, JsonOptions);

        var batch = db.CreateBatch();
        var t1 = batch.StringSetAsync(stockKey, Math.Max(0, availableStock), effectiveTtl);
        var t2 = batch.StringSetAsync(metaKey, metaJson, effectiveTtl);
        batch.Execute();

        await Task.WhenAll(t1, t2);
    }

    public async Task<FlashSaleItemWarmupMeta?> GetFlashSaleItemMetaAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var value = await db.StringGetAsync(FlashSaleRedisKeys.MetaKey(flashSaleId, flashSaleItemId));
        if (!value.HasValue)
        {
            return null;
        }

        return JsonSerializer.Deserialize<FlashSaleItemWarmupMeta>(value.ToString(), JsonOptions);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> GetFlashSaleStocksAsync(
        IReadOnlyList<(Guid FlashSaleId, Guid FlashSaleItemId)> items,
        CancellationToken cancellationToken = default)
    {
        var result = new Dictionary<Guid, int>(items.Count);
        if (items.Count == 0)
        {
            return result;
        }

        var db = _redis.GetDatabase();
        var keys = items
            .Select(i => (RedisKey)FlashSaleRedisKeys.StockKey(i.FlashSaleId, i.FlashSaleItemId))
            .ToArray();

        var values = await db.StringGetAsync(keys);
        for (var i = 0; i < items.Count; i++)
        {
            if (values[i].HasValue && int.TryParse(values[i].ToString(), out var stock))
            {
                result[items[i].FlashSaleItemId] = Math.Max(0, stock);
            }
        }

        return result;
    }

    public async Task<FlashSaleReserveLuaResult> ReserveFlashSaleAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        string idempotencyKey,
        int quantity,
        int perUserLimit,
        TimeSpan userQuotaTtl,
        CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var keys = new RedisKey[]
        {
            FlashSaleRedisKeys.StockKey(flashSaleId, flashSaleItemId),
            FlashSaleRedisKeys.UserBoughtKey(flashSaleId, flashSaleItemId, userId),
            FlashSaleRedisKeys.IdempotencyKey(flashSaleId, flashSaleItemId, userId, idempotencyKey)
        };

        var userTtlSec = Math.Max(60, (long)userQuotaTtl.TotalSeconds);
        const long idemTtlSec = 86_400; // 24 hours

        var args = new RedisValue[]
        {
            quantity,
            perUserLimit,
            userTtlSec,
            idemTtlSec
        };

        var luaResult = (RedisResult[])(await db.ScriptEvaluateAsync(_reserveScript, keys, args))!;
        var statusCode = (long)luaResult[0];
        var remainingStock = (long)luaResult[1];

        return FlashSaleReserveLuaResult.FromLuaCode(statusCode, remainingStock);
    }

    public async Task<FlashSaleReleaseLuaResult> ReleaseFlashSaleAsync(
        Guid flashSaleId,
        Guid flashSaleItemId,
        Guid userId,
        int quantity,
        string? idempotencyKeyToClear = null,
        CancellationToken cancellationToken = default)
    {
        var db = _redis.GetDatabase();
        var clearIdem = !string.IsNullOrWhiteSpace(idempotencyKeyToClear);
        var idemRedisKey = clearIdem
            ? FlashSaleRedisKeys.IdempotencyKey(flashSaleId, flashSaleItemId, userId, idempotencyKeyToClear!)
            : string.Empty;

        var keys = new RedisKey[]
        {
            FlashSaleRedisKeys.StockKey(flashSaleId, flashSaleItemId),
            FlashSaleRedisKeys.UserBoughtKey(flashSaleId, flashSaleItemId, userId),
            idemRedisKey
        };

        var args = new RedisValue[]
        {
            quantity,
            clearIdem ? "1" : "0"
        };

        var luaResult = (RedisResult[])(await db.ScriptEvaluateAsync(_releaseScript, keys, args))!;
        var currentStock = (int)(long)luaResult[1];
        var currentBought = (int)(long)luaResult[2];

        return new FlashSaleReleaseLuaResult(currentStock, currentBought);
    }

    private static string LoadEmbeddedScript(string fileName)
    {
        var assembly = Assembly.GetExecutingAssembly();
        var resourceName = assembly.GetManifestResourceNames()
            .FirstOrDefault(n => n.EndsWith($".{fileName}", StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException($"Embedded Lua script '{fileName}' was not found.");

        using var stream = assembly.GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException($"Could not open stream for Lua script '{resourceName}'.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
