# Framework Usage (AV2200)

| Rule | Guideline |
|------|-----------|
| [AV2202](https://csharpcodingguidelines.com/framework-guidelines/#AV2202) | Prefer idiomatic C# syntax over verbose .NET API calls: tuple literals, `is null`, `is not null`, `??=`, `[]` collection expressions, and C# 14 null-coalescing assignment. |
| [AV2210](https://csharpcodingguidelines.com/framework-guidelines/#AV2210) | Build with the highest warning level and treat warnings as errors. |
| [AV2220](https://csharpcodingguidelines.com/framework-guidelines/#AV2220) | Prefer LINQ extension method syntax over query syntax for simple expressions. |
| [AV2225](https://csharpcodingguidelines.com/framework-guidelines/#AV2225) | Use tuple/record deconstruction to avoid intermediate variables and simplify assignments. |
| [AV2230](https://csharpcodingguidelines.com/framework-guidelines/#AV2230) | Only use the `dynamic` keyword for interop with dynamic languages or APIs; avoid it in hot code paths. |


---

# 依赖注入（DI）

> ASP.NET Core 和 .NET Generic Host 的 DI 容器是应用骨架，配置错误会导致 Captive Dependency、内存泄漏、性能问题。

## 三种生命周期

| 生命周期 | 注册方式 | 何时创建/释放 | 适用场景 |
|----------|----------|---------------|----------|
| **Transient** | `AddTransient<T>()` | 每次请求创建新实例 | 轻量、无状态服务 |
| **Scoped** | `AddScoped<T>()` | 每个 HTTP 请求 / scope 一个实例 | DbContext、UnitOfWork、用户上下文 |
| **Singleton** | `AddSingleton<T>()` | 应用生命周期内一个实例 | 缓存、配置、HttpClient |

## 注册方式

```csharp
// ✅ 接口注册（推荐，可测试、可替换）
services.AddScoped<IUserRepository, UserRepository>();
services.AddScoped<IOrderService, OrderService>();

// ✅ 工厂方法（需要复杂初始化）
services.AddSingleton<ICacheService>(sp =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    return new RedisCacheService(config.GetConnectionString("Redis"));
});

// ✅ 选项模式配置
services.Configure<SmtpSettings>(config.GetSection("Smtp"));

// ❌ 直接注册具体类（丧失可替换性，除非是 internal 类）
services.AddScoped<UserRepository>();
```

## Captive Dependency 反模式

```csharp
// ❌ Singleton 依赖 Scoped — 导致 Scoped 永远不释放
services.AddSingleton<IOrderProcessor, OrderProcessor>();
services.AddScoped<IUserContext, HttpUserContext>(); // OrderProcessor 构造注入 IUserContext

// 后果：第一个请求的 UserContext 被 Singleton 持有，后续请求都复用同一份
// → 用户 A 的数据出现在用户 B 的请求中！

// ✅ 解决方案 1：提升生命周期一致性
services.AddScoped<IOrderProcessor, OrderProcessor>();

// ✅ 解决方案 2：用 IServiceScopeFactory 按需创建 scope
public class OrderProcessor : IOrderProcessor
{
    private readonly IServiceScopeFactory _scopeFactory;
    
    public async Task ProcessAsync(int orderId)
    {
        using var scope = _scopeFactory.CreateScope();
        var userContext = scope.ServiceProvider.GetRequiredService<IUserContext>();
        // ...
    }
}
```

## 规则
- 公开 API 面向接口注册，内部实现类可用具体类型
- 生命周期不能"向下依赖"（Singleton 不能注入 Scoped / Transient）
- 不要在构造函数中做 I/O 操作（数据库查询、HTTP 调用）
- 不要在 Controller 构造函数中注入过多服务（超过 5 个说明职责过多）

---

# 配置管理

> .NET 配置系统支持多来源、分层、热更新。

## 配置来源优先级（后覆盖前）

```
1. appsettings.json（基础值）
2. appsettings.{Environment}.json（环境覆盖）
3. User Secrets（开发环境，不进 Git）
4. 环境变量
5. Azure Key Vault / AWS Secrets Manager（生产环境）
6. 命令行参数（最高优先级）
```

## 推荐模式：Options Pattern

```csharp
// ✅ 定义配置类
public sealed class SmtpSettings
{
    public const string SectionName = "Smtp";
    public required string Host { get; init; }
    public required int Port { get; init; }
    public required string Username { get; init; }
    public required string Password { get; init; }
}

// ✅ 注册
services.Configure<SmtpSettings>(config.GetSection(SmtpSettings.SectionName));

// ✅ 使用（通过 IOptions<T>）
public class EmailService
{
    private readonly SmtpSettings _settings;
    
    public EmailService(IOptions<SmtpSettings> options)
    {
        _settings = options.Value;
    }
}

// ✅ 热更新（配置变化时自动刷新）
services.Configure<SmtpSettings>(config.GetSection(SmtpSettings.SectionName));
// 使用 IOptionsSnapshot<T>（Scoped，每请求刷新）或 IOptionsMonitor<T>（Singleton，实时监听）
```

```csharp
// ❌ 直接读 IConfiguration（分散、无类型安全）
var host = _config["Smtp:Host"];
var port = int.Parse(_config["Smtp:Port"]);
```

## 规则
- 配置必须用 Options Pattern（强类型、可测试、可验证）
- 敏感配置（密码、密钥）禁止放在 `appsettings.json`
- 配置文件加入 `.gitignore` 或用 User Secrets
- 配置变更应支持热更新（`IOptionsSnapshot<T>` / `IOptionsMonitor<T>`）

---

# 日志规范

> 结构化日志是生产环境排查问题的生命线。

## 使用 ILogger<T>

```csharp
// ✅ 通过 DI 注入
public class OrderService(ILogger<OrderService> logger)
{
    public async Task CreateOrderAsync(OrderRequest request, CancellationToken ct)
    {
        logger.LogInformation("Creating order for customer {CustomerId}, items: {ItemCount}",
            request.CustomerId, request.Items.Count);
        
        try
        {
            var order = await _repo.SaveAsync(request, ct);
            logger.LogInformation("Order {OrderId} created successfully", order.Id);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to create order for customer {CustomerId}",
                request.CustomerId);
            throw;
        }
    }
}
```

## 日志级别

| 级别 | 何时使用 | 示例 |
|------|----------|------|
| **Trace** | 最详细，仅开发调试 | 方法入参、循环内变量 |
| **Debug** | 开发/测试环境诊断 | SQL 查询、API 响应 |
| **Information** | 业务里程碑 | 用户登录、订单创建、支付完成 |
| **Warning** | 异常但可恢复 | 重试成功、降级处理、即将到期 |
| **Error** | 功能失败 | 数据库异常、第三方 API 失败 |
| **Critical** | 系统级灾难 | 应用启动失败、数据库连接全部断开 |

## 规则
- **禁止 `Console.WriteLine`** 做日志（生产环境不可追踪）
- 使用结构化占位符 `{Placeholder}`，不用字符串拼接或插值
- 日志中禁止输出敏感信息（密码、Token、连接字符串、身份证号）
- 异常日志必须传 `ex` 作为第一个参数（保留堆栈）
- 日志消息用完整句子，首字母大写
- 生产环境日志级别设为 `Information`，开发设为 `Debug`

## 推荐日志框架
- **Serilog**：结构化日志最佳实践，丰富的 Sink 生态
- **NLog**：老牌稳定，配置灵活
- **Microsoft.Extensions.Logging**：内置抽象，搭配上述框架使用
