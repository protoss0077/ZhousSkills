# Caching — 缓存规范

> 缓存是性能倍增器，也是数据一致性的定时炸弹。用对了，响应时间从 200ms 降到 5ms；用错了，用户看到别人的数据。

## 缓存层次

| 层次 | 实现 | 延迟 | 容量 | 适用场景 |
|------|------|------|------|---------|
| L1 内存缓存 | `IMemoryCache` | < 1ms | 受限于进程内存 | 高频读取、小数据 |
| L2 分布式缓存 | `IDistributedCache` + Redis | 1-5ms | 大 | 跨实例共享、大数据 |
| L3 响应缓存 | `ResponseCache` 特性 | 0ms（CDN/浏览器） | 大 | GET 请求静态化 |

## IMemoryCache

```csharp
// ✅ 注册
builder.Services.AddMemoryCache(options =>
{
    options.SizeLimit = 1024; // 最大条目数
    options.CompactionPercentage = 0.2; // 达到限制时淘汰 20%
    options.ExpirationScanFrequency = TimeSpan.FromMinutes(5);
});

// ✅ 使用：Cache-Aside 模式
public class ProductService(
    IMemoryCache cache,
    IProductRepository repo,
    ILogger<ProductService> logger) : IProductService
{
    public async Task<ProductDto?> GetByIdAsync(int id, CancellationToken ct)
    {
        var cacheKey = $"product:{id}";

        if (cache.TryGetValue(cacheKey, out ProductDto? cached))
        {
            logger.LogDebug("Cache hit: {Key}", cacheKey);
            return cached;
        }

        logger.LogDebug("Cache miss: {Key}", cacheKey);
        var product = await repo.GetByIdAsync(id, ct);
        if (product is null)
        {
            // ✅ 缓存空值，防止穿透（短过期）
            cache.Set(cacheKey, (ProductDto?)null,
                new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30),
                    Size = 1
                });
            return null;
        }

        var dto = product.ToDto();
        cache.Set(cacheKey, dto, new MemoryCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10),
            SlidingExpiration = TimeSpan.FromMinutes(2),
            Size = 1,
            Priority = CacheItemPriority.Normal
        });
        return dto;
    }

    // ✅ 写操作时主动失效缓存
    public async Task UpdateAsync(int id, UpdateProductRequest request, CancellationToken ct)
    {
        await repo.UpdateAsync(id, request, ct);
        cache.Remove($"product:{id}");
    }
}
```

## IDistributedCache（Redis）

```csharp
// ✅ 注册 Redis 分布式缓存
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = builder.Configuration.GetConnectionString("Redis");
    options.InstanceName = "MyApp:"; // key 前缀
    options.ConfigurationOptions = new StackExchange.Redis.ConfigurationOptions
    {
        EndPoints = { { "redis-host", 6379 } },
        AbortOnConnectFail = false,
        ConnectTimeout = 5000,
        SyncTimeout = 5000
    };
});

// ✅ 泛型扩展方法——简化序列化
public static class DistributedCacheExtensions
{
    public static async Task<T?> GetAsync<T>(
        this IDistributedCache cache, string key, CancellationToken ct = default)
    {
        var bytes = await cache.GetAsync(key, ct);
        if (bytes is null) return default;
        return JsonSerializer.Deserialize<T>(bytes);
    }

    public static async Task SetAsync<T>(
        this IDistributedCache cache, string key, T value,
        DistributedCacheEntryOptions? options = null,
        CancellationToken ct = default)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(value);
        await cache.SetAsync(key, bytes, options ?? new DistributedCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30),
            SlidingExpiration = TimeSpan.FromMinutes(5)
        }, ct);
    }
}

// 使用
public class OrderService(IDistributedCache cache, IOrderRepository repo)
{
    public async Task<OrderDto?> GetAsync(int id, CancellationToken ct)
    {
        var key = $"order:{id}";
        var cached = await cache.GetAsync<OrderDto>(key, ct);
        if (cached is not null) return cached;

        var order = await repo.GetByIdAsync(id, ct);
        if (order is null)
        {
            // 缓存空值，防穿透
            await cache.SetAsync(key, new OrderDto { IsNull = true },
                new() { AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30) }, ct);
            return null;
        }

        var dto = order.ToDto();
        await cache.SetAsync(key, dto, ct: ct);
        return dto;
    }
}
```

## 缓存策略

### 防止缓存穿透（空值攻击）

```csharp
// ✅ 方案1：缓存空值（短过期）
if (result is null)
{
    cache.Set(key, NullValue.Instance, TimeSpan.FromSeconds(30));
    return null;
}

// ✅ 方案2：布隆过滤器（大量不存在的 key）
// 适用于用户 ID 校验：先检查布隆过滤器，不在则直接返回
```

### 防止缓存雪崩（集中过期）

```csharp
// ✅ 过期时间加随机偏移
var expiry = TimeSpan.FromMinutes(30) + TimeSpan.FromSeconds(Random.Shared.Next(0, 300));
cache.Set(key, value, new() { AbsoluteExpirationRelativeToNow = expiry });

// ✅ 使用后台线程异步刷新（永不过期，后台更新）
public async Task<T> GetOrRefreshAsync<T>(string key, Func<Task<T>> factory, CancellationToken ct)
{
    var cached = await cache.GetAsync<T>(key, ct);
    if (cached is not null)
    {
        // 后台异步刷新，不阻塞当前请求
        _ = Task.Run(async () =>
        {
            var fresh = await factory();
            await cache.SetAsync(key, fresh, ct: CancellationToken.None);
        }, CancellationToken.None);
        return cached;
    }
    var result = await factory();
    await cache.SetAsync(key, result, ct: ct);
    return result;
}
```

### 缓存互斥锁（防止并发击穿）

```csharp
// ✅ SemaphoreSlim 限制同一 key 的并发重建
private static readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new();

public async Task<T?> GetWithLockAsync<T>(string key, Func<Task<T?>> factory, CancellationToken ct)
{
    var cached = await cache.GetAsync<T>(key, ct);
    if (cached is not null) return cached;

    var lockObj = _locks.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));
    await lockObj.WaitAsync(ct);
    try
    {
        // 双重检查
        cached = await cache.GetAsync<T>(key, ct);
        if (cached is not null) return cached;

        var result = await factory();
        if (result is not null)
            await cache.SetAsync(key, result, ct: ct);
        return result;
    }
    finally
    {
        lockObj.Release();
    }
}
```

## 响应缓存

```csharp
// ✅ GET 端点响应缓存（服务端）
[HttpGet("/api/products")]
[ResponseCache(Duration = 60, VaryByQueryKeys = new[] { "page", "pageSize" })]
public async Task<ActionResult<PagedResult<ProductDto>>> GetProducts(
    [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
{
    // ...
}

// ✅ 输出缓存（.NET 7+，更灵活）
builder.Services.AddOutputCache(options =>
{
    options.AddBasePolicy(builder => builder.With(c =>
        c.HttpContext.Request.Method == HttpMethods.Get));
    options.AddPolicy("ProductsCache", builder => builder
        .Expire(TimeSpan.FromMinutes(5))
        .VaryByQueryKeys("page", "pageSize"));
});

app.UseOutputCache();
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 缓存 key 仅用 ID | 跨资源类型冲突 | `product:{id}` 格式 |
| 无过期时间 | 内存无限增长 | Absolute + Sliding 组合 |
| 不缓存空值 | 缓存穿透，DB 被打爆 | 空值短过期 |
| 过期时间完全一致 | 缓存雪崩 | 加随机偏移 |
| 写操作不清缓存 | 读到旧数据 | 写后主动 Remove |
| 缓存敏感数据 | 内存 dump 泄露 | 加密或不缓存 |
