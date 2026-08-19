# Logging & Diagnostics — 日志与诊断规范

> 日志是生产环境的眼睛。写错了，出了事你什么也看不见。

## 结构化日志原则

```csharp
// ✅ 正确：结构化占位符，支持日志系统索引和查询
_logger.LogInformation("Order {OrderId} created for customer {CustomerId} with total {Total:C}",
    order.Id, order.CustomerId, order.Total);

// ❌ 错误：字符串插值——无法结构化，每次调用都分配字符串
_logger.LogInformation($"Order {order.Id} created");
```

## 日志级别策略

| 级别 | 用途 | 生产环境 | 开发环境 |
|------|------|---------|---------|
| Trace | 极详细的诊断数据 | ❌ 禁用 | 按需开启 |
| Debug | 开发调试信息 | ❌ 禁用 | ✅ |
| Information | 应用流程跟踪 | ✅ 最低级别 | ✅ |
| Warning | 异常但可恢复的事件 | ✅ | ✅ |
| Error | 操作失败，但不崩溃 | ✅ | ✅ |
| Critical | 需要立即处理的故障 | ✅ | ✅ |

```json
// appsettings.Production.json
{
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning",
      "Microsoft.EntityFrameworkCore": "Warning",
      "System.Net.Http.HttpClient": "Warning"
    }
  }
}
```

## ILogger<T> 使用规范

```csharp
// ✅ 使用泛型 ILogger<T>，类别自动设为类型全名
public class OrderService(
    IOrderRepository orderRepo,
    ILogger<OrderService> logger) : IOrderService
{
    public async Task<OrderDto> GetByIdAsync(int id, CancellationToken ct)
    {
        logger.LogInformation("Fetching order {OrderId}", id);

        var order = await orderRepo.GetByIdAsync(id, ct);
        if (order is null)
        {
            logger.LogWarning("Order {OrderId} not found", id);
            return null!;
        }

        return order.ToDto();
    }
}

// ❌ 错误：手动创建 logger、非泛型 logger
var logger = new LoggerFactory().CreateLogger("MyCategory");
```

## 异常记录

```csharp
// ✅ 正确：异常对象作为第一个参数传入，堆栈信息完整保留
try
{
    await _httpClient.SendAsync(request, ct);
}
catch (HttpRequestException ex)
{
    logger.LogError(ex, "Failed to call {ServiceName} at {Url}",
        serviceName, request.RequestUri);
    throw;
}

// ❌ 错误：只记录 Message，丢失堆栈
logger.LogError($"Error: {ex.Message}");
```

## 日志作用域（Log Scopes）

```csharp
// ✅ 将一组相关操作关联起来（如事务 ID）
public async Task ProcessOrderAsync(int orderId, CancellationToken ct)
{
    using (logger.BeginScope(new Dictionary<string, object>
    {
        ["OrderId"] = orderId,
        ["CorrelationId"] = Guid.NewGuid()
    }))
    {
        logger.LogInformation("Starting order processing");
        await ValidateOrderAsync(orderId, ct);
        await ChargePaymentAsync(orderId, ct);
        logger.LogInformation("Order processing completed");
    }
}
// 输出中每条日志都带有 OrderId 和 CorrelationId
```

## Serilog 集成

```csharp
// Program.cs
builder.Host.UseSerilog((context, config) =>
{
    config
        .ReadFrom.Configuration(context.Configuration)
        .MinimumLevel.Information()
        .MinimumLevel.Override("Microsoft", LogEventLevel.Warning)
        .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
        .Enrich.FromLogContext()
        .Enrich.WithMachineName()
        .Enrich.WithEnvironmentName()
        .Enrich.WithThreadId()
        .WriteTo.Console(
            outputTemplate: "[{Timestamp:HH:mm:ss} {Level:u3}] [{ThreadId}] {Message:lj}{NewLine}{Exception}")
        .WriteTo.File(
            "logs/app-.log",
            rollingInterval: RollingInterval.Day,
            retainedFileCountLimit: 30,
            outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] {Message:lj}{NewLine}{Exception}");

    if (context.HostingEnvironment.IsProduction())
    {
        config.WriteTo.Seq(context.Configuration["Seq:Url"]!);
    }
});

// appsettings.json
{
  "Serilog": {
    "MinimumLevel": {
      "Default": "Information",
      "Override": {
        "Microsoft": "Warning",
        "System": "Warning"
      }
    }
  }
}
```

## 高性能日志（LoggerMessage）

```csharp
// ✅ 高频日志路径使用 LoggerMessage 源生成器（零分配）
public static partial class LogMessages
{
    [LoggerMessage(
        EventId = 1001,
        Level = LogLevel.Information,
        Message = "Order {OrderId} created for customer {CustomerId}")]
    public static partial void OrderCreated(
        ILogger logger, int orderId, int customerId);

    [LoggerMessage(
        EventId = 2001,
        Level = LogLevel.Error,
        Message = "Failed to process order {OrderId}")]
    public static partial void OrderProcessingFailed(
        ILogger logger, int orderId, Exception ex);
}

// 使用
LogMessages.OrderCreated(logger, order.Id, order.CustomerId);
```

## 诊断工具

| 工具 | 用途 | 使用时机 |
|------|------|---------|
| `dotnet-dump` | 采集进程 dump | 内存泄漏、崩溃分析 |
| `dotnet-trace` | 采集 EventPipe trace | CPU profiling |
| `dotnet-counters` | 实时监控 GC/线程池 | 性能问题排查 |
| `dotnet-gcdump` | 采集 GC heap dump | 对象泄漏分析 |

```bash
# 实时监控 GC 和线程池
dotnet-counters monitor -p <pid> --counters System.Runtime

# 采集 30 秒 CPU trace
dotnet-trace collect -p <pid> --duration 00:00:30

# 采集 heap dump
dotnet-gcdump collect -p <pid>
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 字符串插值日志 | 无法结构化，每次分配 | 结构化占位符 `"{Key}", value` |
| 日志中记敏感信息 | 安全泄露 | 脱敏或省略 |
| 不区分日志级别 | 生产环境噪音过多 | 生产 Information+，框架 Warning+ |
| catch 块只记 Message | 丢失堆栈 | `LogError(ex, ...)` |
| 不用 LoggerMessage | 高频路径性能差 | `[LoggerMessage]` 源生成器 |
