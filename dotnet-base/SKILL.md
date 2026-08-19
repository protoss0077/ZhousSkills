---
name: dotnet-base
description: .NET 平台层编码规范。覆盖 DI、配置、日志、Host、HTTP 客户端、缓存、序列化、API、架构、EF Core、认证、云原生。
version: "1.0.0"
domain: backend
triggers: .NET 8, .NET 9, ASP.NET Core, DI, Configuration, ILogger, Generic Host, HttpClientFactory, IMemoryCache, IDistributedCache, System.Text.Json, Minimal APIs, Clean Architecture, EF Core, JWT, Docker, Kubernetes, OpenTelemetry
role: platform-engineer
scope: infrastructure
output-format: code + rules
---

# dotnet-base — .NET 平台层编码规范

> .NET 应用怎么搭好。DI 容器、配置系统、日志诊断、Generic Host、HTTP 客户端、缓存、序列化——这些是平台基建，不是业务逻辑。基建塌了，上层全歪。

---

## Core Workflow（核心工作流）

### 流程1：新项目搭建

1. 确认目标框架（.NET 8+ / .NET 9）和项目模板（Web API / Worker / gRPC）
2. 搭建 Clean Architecture 分层 → 加载 `clean-architecture.md`
3. 配置 Generic Host 启动管线 → 加载 `generic-host.md`
4. 注册 DI 容器，确认生命周期正确 → 加载 `dependency-injection.md`
5. 接入配置系统（Options Pattern） → 加载 `configuration.md`
6. 搭建日志框架（ILogger + Serilog） → 加载 `logging-diagnostics.md`
7. 接入数据访问层（EF Core） → 加载 `entity-framework.md`
8. 配置认证授权 → 加载 `authentication.md`
9. 接入 HTTP 客户端（IHttpClientFactory + Polly） → 加载 `http-client.md`
10. 配置缓存策略 → 加载 `caching.md`
11. 配置序列化 → 加载 `serialization.md`
12. 搭建 API 端点 → 加载 `minimal-apis.md`
13. 容器化 + 可观测性 → 加载 `cloud-native.md`

### 流程2：代码审查（平台层）

1. 检查 DI 生命周期：Singleton 是否注入了 Scoped？→ `dependency-injection.md`
2. 检查配置绑定：是否使用 IOptions 而非直接读 IConfiguration？→ `configuration.md`
3. 检查日志：是否使用结构化日志？是否有 string interpolation？→ `logging-diagnostics.md`
4. 检查 EF Core 查询：是否有 N+1？是否遗漏 AsNoTracking？→ `entity-framework.md`
5. 检查 HTTP 客户端：是否直接 new HttpClient？→ `http-client.md`
6. 检查缓存：缓存 key 是否唯一？过期策略是否合理？→ `caching.md`
7. 检查序列化：JsonSerializerOptions 是否复用？→ `serialization.md`
8. 检查认证：JWT 密钥是否硬编码？ClockSkew 是否归零？→ `authentication.md`

### 流程3：问题诊断与修复

1. **DI 循环依赖** → `dependency-injection.md`（检查 Scope 图）
2. **配置不生效** → `configuration.md`（检查绑定顺序、环境变量覆盖）
3. **内存泄漏** → `logging-diagnostics.md` + `cloud-native.md`（检查 IDisposable、Singleton 持有 Scoped）
4. **数据库超时** → `entity-framework.md`（检查查询计划、SplitQuery）
5. **HTTP 调用雪崩** → `http-client.md`（检查熔断/重试策略）
6. **缓存穿透** → `caching.md`（检查空值缓存、互斥锁）
7. **启动缓慢** → `generic-host.md`（检查 Host 生命周期、延迟初始化）

---

## Reference Guide（参考文件索引）

| # | Reference 文件 | 覆盖领域 | 加载时机 |
|---|---------------|---------|---------|
| 1 | `references/dependency-injection.md` | DI 容器、生命周期、Keyed Services | 注册服务、排查生命周期问题 |
| 2 | `references/configuration.md` | 配置系统、Options Pattern、Secrets | 读取配置、多环境部署 |
| 3 | `references/logging-diagnostics.md` | ILogger、Serilog、结构化日志、诊断 | 接入日志、排查性能 |
| 4 | `references/generic-host.md` | Generic Host、BackgroundService、启动管线 | 搭建 Host、Worker Service |
| 5 | `references/http-client.md` | HttpClientFactory、Polly、弹性策略 | HTTP 调用、微服务通信 |
| 6 | `references/caching.md` | IMemoryCache、IDistributedCache、Redis | 缓存策略、性能优化 |
| 7 | `references/serialization.md` | System.Text.Json、源生成器、序列化策略 | JSON 处理、API 序列化 |
| 8 | `references/minimal-apis.md` | Minimal APIs、端点路由、过滤器 | 创建 API 端点 |
| 9 | `references/clean-architecture.md` | 分层架构、CQRS、MediatR | 项目结构设计 |
| 10 | `references/entity-framework.md` | EF Core、DbContext、迁移、查询优化 | 数据访问层 |
| 11 | `references/authentication.md` | JWT、Identity、Policy 授权 | 认证授权 |
| 12 | `references/cloud-native.md` | Docker、K8s、健康检查、OpenTelemetry | 容器化部署、可观测性 |

---

## Scene Routing（场景路由）

| # | 场景 | 首要 Reference | 辅助 Reference |
|---|------|---------------|---------------|
| 1 | 注册服务到 DI 容器，选择生命周期 | `dependency-injection.md` | `configuration.md` |
| 2 | Singleton 中需要使用 Scoped 服务 | `dependency-injection.md` | `generic-host.md` |
| 3 | 配置 appsettings / 环境变量 / Secrets | `configuration.md` | `cloud-native.md` |
| 4 | 使用 Options Pattern 绑定配置节 | `configuration.md` | `dependency-injection.md` |
| 5 | 接入结构化日志（Serilog / ILogger） | `logging-diagnostics.md` | `cloud-native.md` |
| 6 | 搭建 BackgroundService / Worker | `generic-host.md` | `logging-diagnostics.md` |
| 7 | 配置 HTTP 客户端 + 重试 + 熔断 | `http-client.md` | `cloud-native.md` |
| 8 | 实现内存缓存 / 分布式缓存 | `caching.md` | `cloud-native.md` |
| 9 | 配置 JSON 序列化选项 | `serialization.md` | `minimal-apis.md` |
| 10 | 创建 Minimal API 端点 | `minimal-apis.md` | `clean-architecture.md` |
| 11 | 设计 Clean Architecture 分层 | `clean-architecture.md` | `dependency-injection.md` |
| 12 | EF Core 查询优化 / 迁移 | `entity-framework.md` | `caching.md` |
| 13 | JWT 认证 + Policy 授权 | `authentication.md` | `configuration.md` |
| 14 | Docker 多阶段构建 + K8s 部署 | `cloud-native.md` | `generic-host.md` |
| 15 | 健康检查 + 优雅停机 | `cloud-native.md` | `generic-host.md` |
| 16 | OpenTelemetry 可观测性接入 | `cloud-native.md` | `logging-diagnostics.md` |
| 17 | 排查 DI 循环依赖 / 内存泄漏 | `dependency-injection.md` | `logging-diagnostics.md` |
| 18 | HttpClient 连接池耗尽 | `http-client.md` | `cloud-native.md` |
| 19 | 缓存穿透 / 缓存雪崩 | `caching.md` | `http-client.md` |
| 20 | 启动性能优化 | `generic-host.md` | `serialization.md` |

---

## MUST DO（≥25 条）

### DI 容器
1. **必须使用构造函数注入**，禁止属性注入或服务定位器模式。
2. **必须为每个服务选择正确的生命周期**：Transient（轻量无状态）、Scoped（每请求一个）、Singleton（全局唯一无状态）。
3. **必须在应用启动时注册所有服务**，不要运行时动态注册。
4. **必须使用 `IServiceScopeFactory` 在 BackgroundService 中创建 Scope**。

### 配置系统
5. **必须使用 Options Pattern（IOptions<T>）绑定配置**，禁止直接注入 IConfiguration 到处 GetSection。
6. **必须在敏感配置上使用 User Secrets（开发）或 Key Vault（生产）**，禁止明文存储密钥。
7. **必须验证配置绑定结果**：使用 DataAnnotations 或 `IValidateOptions<T>`。

### 日志
8. **必须使用结构化日志**，占位符用命名参数：`_logger.LogInformation("User {UserId} logged in", userId)`。
9. **必须使用 `ILogger<T>` 泛型注入**，类别自动为类型全名。
10. **必须在生产环境使用 Serilog + Seq / ELK / OpenTelemetry**，不要只用 Console Provider。
11. **必须为日志配置合理的级别过滤**：生产环境最低 Information，框架类 Warning。

### Generic Host
12. **必须使用 Generic Host（HostApplicationBuilder）**，不要裸建 ServiceProvider。
13. **必须在 BackgroundService.ExecuteAsync 中检查 `stoppingToken.IsCancellationRequested`**。
14. **必须配置 `ShutdownTimeout`**，给后台服务足够的清理时间。

### HTTP 客户端
15. **必须使用 `IHttpClientFactory` 管理 HttpClient 生命周期**，禁止 `new HttpClient()`。
16. **必须为外部 HTTP 调用配置 Polly 重试 + 熔断策略**。
17. **必须传递 CancellationToken 到所有 HTTP 调用**。

### 缓存
18. **必须在缓存 key 中包含租户/版本等区分维度**，防止跨用户数据泄漏。
19. **必须为分布式缓存设置合理的过期时间**（Absolute + Sliding 组合）。
20. **必须处理缓存穿透**：空值短缓存 + 互斥锁。

### 序列化
21. **必须复用 `JsonSerializerOptions` 实例**（静态或 DI 注册），不要每次调用新建。
22. **必须在 AOT 场景使用 JsonSerializerContext 源生成器**。
23. **必须配置 `PropertyNamingPolicy = JsonNamingPolicy.CamelCase`** 给前端 API。

### 通用
24. **必须启用 Nullable Reference Types**：`<Nullable>enable</Nullable>`。
25. **必须使用 `async/await` 处理所有 I/O 操作**，禁止 `.Result` / `.Wait()`。
26. **必须实现 `IDisposable` / `IAsyncDisposable` 的正确释放模式**。
27. **必须使用 `record` 类型作为 DTO / 不可变数据载体**。
28. **必须在所有公共 API 上标注 `.Produces<T>()` 响应类型**。

---

## MUST NOT DO（≥20 条）

1. **禁止 Singleton 服务注入 Scoped 依赖**——这会导致 Scoped 实例被提升为事实上的 Singleton。
2. **禁止在构造函数中做 I/O 操作**（数据库查询、HTTP 调用、文件读取）。
3. **禁止使用 `ServiceLocator` 模式**（`IServiceProvider.GetRequiredService` 散落在业务代码中）。
4. **禁止在 `appsettings.json` 中硬编码连接字符串和密钥**。
5. **禁止直接注入 `IConfiguration` 到业务层**——用 Options Pattern 封装。
6. **禁止在日志中使用字符串插值**：❌ `$"User {userId}"` → ✅ `"User {UserId}", userId`。
7. **禁止在日志中记录敏感信息**（密码、Token、信用卡号、PII）。
8. **禁止在 `new HttpClient()` 中使用**——导致端口耗尽（socket exhaustion）。
9. **禁止在 HTTP 调用中省略 CancellationToken**。
10. **禁止每次请求新建 `JsonSerializerOptions`**——性能损耗巨大。
11. **禁止使用 `BinaryFormatter`**——已废弃，存在远程代码执行漏洞。
12. **禁止在 Singleton 中缓存 DbContext 或任何 Scoped 服务**。
13. **禁止在 BackgroundService 构造函数中注入 Scoped 服务**——必须通过 Scope Factory。
14. **禁止使用 `.Result` 或 `.Wait()` 同步等待异步操作**——导致死锁。
15. **禁止在 EF Core 查询中使用客户端评估**（`AsEnumerable` 前的筛选不在 DB 执行）。
16. **禁止暴露 Domain Entity 到 API 响应**——必须用 DTO 隔离。
17. **禁止在生产环境启用 Swagger UI**——仅 Development 环境。
18. **禁止在 JWT 中使用弱密钥**——Secret 至少 32 字符，使用 HMAC-SHA256。
19. **禁止将 `ClockSkew` 保留为默认值**——必须设为 `TimeSpan.Zero`。
20. **禁止在缓存 key 中仅使用 ID**——必须包含资源类型前缀（如 `product:{id}`）。
21. **禁止使用 `XmlSerializer` 处理不受信任的输入**——存在 XXE 攻击风险。
22. **禁止在 Startup 中同步调用异步方法**——使用 `app.RunAsync()`。

---

## Quick Reference

| 概念 | 正确做法 | 错误做法 |
|------|---------|---------|
| DI 生命周期 | Singleton → 只依赖 Singleton/无状态 | Singleton 注入 Scoped |
| 配置读取 | `IOptions<T>` + DataAnnotation 验证 | `IConfiguration["key"]` 散落 |
| 日志 | 结构化占位符 `"{UserId}", userId` | 字符串插值 `$"User {userId}"` |
| HTTP 客户端 | `IHttpClientFactory` + Polly | `new HttpClient()` |
| 缓存 | 分层：Memory → Distributed → 穿透保护 | 无过期时间的永久缓存 |
| 序列化 | 复用 Options + 源生成器（AOT） | 每次 new JsonSerializerOptions |
| 认证 | JWT + Policy + ClockSkew.Zero | 硬编码密钥 + 无授权策略 |

---

## Common Pitfalls（常见陷阱速查）

### 启动顺序陷阱

```csharp
// ❌ 中间件顺序错误
app.UseAuthorization();  // 在 Authentication 之前——无效！
app.UseAuthentication();

// ✅ 正确顺序
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers(); // 或 MapGet/MapPost 等端点
```

### 异步死锁

```csharp
// ❌ .Result 导致死锁（同步上下文等待异步完成）
public string GetData()
{
    return _httpClient.GetStringAsync("/api/data").Result; // 死锁！
}

// ✅ 全链路 async
public async Task<string> GetDataAsync(CancellationToken ct)
{
    return await _httpClient.GetStringAsync("/api/data", ct);
}
```

### DbContext 线程安全

```csharp
// ❌ 多个线程同时使用同一个 DbContext
public class ProductService
{
    private readonly AppDbContext _db;
    public async Task DoTwoThingsAsync()
    {
        var task1 = _db.Products.FirstAsync();
        var task2 = _db.Categories.ToListAsync(); // 并发操作 DbContext = 异常！
        await Task.WhenAll(task1, task2);
    }
}

// ✅ 每个操作一个 DbContext，或使用 AsNoTracking + 独立查询
```

### 配置覆盖链

```
appsettings.json → appsettings.{Env}.json → User Secrets → 环境变量 → 命令行

优先级：命令行 > 环境变量 > User Secrets > appsettings.{Env} > appsettings
```


