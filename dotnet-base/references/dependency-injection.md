# Dependency Injection — DI 容器规范

> DI 是 .NET 平台的一等公民。生命周期选错，应用要么内存泄漏，要么数据错乱。

## 三种生命周期

| 生命周期 | 注册方法 | 创建时机 | 典型场景 |
|---------|---------|---------|---------|
| Transient | `AddTransient<T, TImpl>()` | 每次请求创建一个新实例 | 轻量无状态服务 |
| Scoped | `AddScoped<T, TImpl>()` | 每个请求 Scope 一个实例 | DbContext、 per-request 服务 |
| Singleton | `AddSingleton<T, TImpl>()` | 应用启动创建一个，全局共享 | 缓存、配置、无状态工具 |

```csharp
// ✅ 正确：清晰的生命周期选择
builder.Services.AddTransient<IEmailSender, SmtpEmailSender>();
builder.Services.AddScoped<IOrderService, OrderService>();
builder.Services.AddSingleton<ICacheService, InMemoryCacheService>();

// ❌ 错误：Scoped DbContext 注入到 Singleton
builder.Services.AddSingleton<IOrderService, OrderService>(); // OrderService 依赖 DbContext(Scoped)
// → DbContext 被提升为事实 Singleton，并发访问导致异常
```

## 生命周期陷阱

### 陷阱1：Captive Dependency（俘虏依赖）

```csharp
// ❌ Singleton 注入 Scoped → DbContext 永不被释放
public class SingletonCache
{
    private readonly AppDbContext _db; // Scoped!
    public SingletonCache(AppDbContext db) => _db = db;
}

// ✅ 正确：注入 IServiceScopeFactory，按需创建 Scope
public class SingletonCache
{
    private readonly IServiceScopeFactory _scopeFactory;
    public SingletonCache(IServiceScopeFactory scopeFactory) => _scopeFactory = scopeFactory;

    public async Task<T?> GetAsync<T>(string key, CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.Set<T>().FindAsync(new object[] { key }, ct);
    }
}
```

### 陷阱2：BackgroundService 中的 Scoped 服务

```csharp
// ❌ 错误：构造函数注入 Scoped
public class MyWorker : BackgroundService
{
    private readonly AppDbContext _db; // Scoped 被提升为 Singleton
    public MyWorker(AppDbContext db) => _db = db;
}

// ✅ 正确：通过 IServiceScopeFactory 创建 Scope
public sealed class MyWorker(
    ILogger<MyWorker> logger,
    IServiceScopeFactory scopeFactory) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            // 使用 db 进行数据操作
            await ProcessBatchAsync(db, stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
        }
    }
}
```

## Keyed Services（.NET 8+）

```csharp
// 注册多个同接口实现
builder.Services.AddKeyedSingleton<ICache, RedisCache>("redis");
builder.Services.AddKeyedSingleton<ICache, MemoryCache>("memory");

// 消费：通过 [FromKeyedServices] 特性指定
public class OrderService
{
    private readonly ICache _cache;
    public OrderService([FromKeyedServices("redis")] ICache cache) => _cache = cache;
}

// KeyedService.AnyKey：任意 key 的兜底注册
builder.Services.AddKeyedSingleton<ICache>(KeyedService.AnyKey, (sp, key) =>
    new DefaultCache(key?.ToString() ?? "unknown"));
```

## 注册模式

### 批量注册

```csharp
// ❌ 逐个注册——容易遗漏
builder.Services.AddScoped<IUserRepo, UserRepo>();
builder.Services.AddScoped<IOrderRepo, OrderRepo>();
builder.Services.AddScoped<IProductRepo, ProductRepo>();

// ✅ 程序集扫描批量注册
builder.Services.Scan(scan => scan
    .FromAssemblyOf<Program>()
    .AddClasses(classes => classes.AssignableTo(typeof(IRepository<>)))
    .AsImplementedInterfaces()
    .WithScopedLifetime());
```

### 工厂委托

```csharp
// ✅ 复杂初始化逻辑用工厂委托
builder.Services.AddSingleton<ISmtpClient>(sp =>
{
    var config = sp.GetRequiredService<IOptions<SmtpSettings>>().Value;
    var client = new SmtpClient(config.Host, config.Port);
    client.Credentials = new NetworkCredential(config.User, config.Password);
    client.EnableSsl = config.UseSsl;
    return client;
});
```

### 扩展方法封装

```csharp
// ✅ 每个层的 DI 注册封装为扩展方法
public static class ApplicationDependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddMediatR(cfg =>
            cfg.RegisterServicesFromAssembly(typeof(Application.AssemblyMarker).Assembly));
        services.AddValidatorsFromAssembly(typeof(Application.AssemblyMarker).Assembly);
        services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
        return services;
    }
}

// Program.cs
builder.Services
    .AddApplication()
    .AddInfrastructure(builder.Configuration)
    .AddApiServices();
```

## 构造函数注入规范

```csharp
// ✅ 只保留一个构造函数，所有依赖通过构造函数注入
public sealed class OrderService(
    IOrderRepository orderRepo,
    IEventBus eventBus,
    ILogger<OrderService> logger) : IOrderService
{
    public async Task<OrderDto> CreateAsync(CreateOrderRequest request, CancellationToken ct)
    {
        logger.LogInformation("Creating order for {CustomerId}", request.CustomerId);
        var order = Order.Create(request);
        await orderRepo.AddAsync(order, ct);
        await eventBus.PublishAsync(new OrderCreatedEvent(order.Id), ct);
        return order.ToDto();
    }
}

// ❌ 多个构造函数——DI 容器无法确定选哪个
public class OrderService
{
    public OrderService() { }
    public OrderService(IOrderRepository repo) { }
    public OrderService(IOrderRepository repo, IEventBus bus) { } // 歧义
}
```

## Scope Validation

```csharp
// 开发环境默认开启 Scope 验证
// Production 环境建议关闭以避免性能开销
if (builder.Environment.IsDevelopment())
{
    builder.Services.AddOptions<ServiceProviderOptions>()
        .Configure(o =>
        {
            o.ValidateScopes = true;
            o.ValidateOnBuild = true;
        });
}
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| ServiceLocator | 隐藏依赖，无法静态分析 | 构造函数注入 |
| 属性注入 | 依赖可选，运行时报错 | 构造函数注入（必须依赖） |
| 运行时注册 | 线程不安全，无法验证 | 启动时注册 |
| new 具体类 | 无法替换、无法测试 | 通过接口注入 |
| 构造函数做 I/O | 启动慢、无法控制失败 | 延迟到方法调用 |
