# Generic Host — 通用主机规范

> Generic Host 是 .NET 应用的心脏。它管理启动、生命周期、依赖注入容器。理解它，你才能理解应用什么时候活、什么时候死。

## Host 模型选择

| 模型 | 适用场景 | 模板 |
|------|---------|------|
| `WebApplication` | HTTP API（Web API、Minimal API） | `web` / `webapi` |
| `HostApplicationBuilder` | 非 HTTP 后台服务（Worker、控制台） | `worker` |

```csharp
// ✅ Web 应用
var builder = WebApplication.CreateBuilder(args);
// ... 配置服务
var app = builder.Build();
// ... 配置中间件
app.Run(); // 同步阻塞
// 或 await app.RunAsync(); // 推荐异步

// ✅ Worker / 后台服务
var builder = Host.CreateApplicationBuilder(args);
builder.Services.AddHostedService<MyWorker>();
using var host = builder.Build();
await host.RunAsync();
```

## 启动生命周期

Host 启动顺序：

```
1. 加载配置源（appsettings → 环境变量 → 命令行）
2. 构建 IConfiguration
3. 注册 ILogger 工厂
4. 执行 ConfigureServices（DI 注册）
5. 构建 IServiceProvider
6. 启动 IHostedService（BackgroundService）
7. 应用就绪，开始处理请求
```

```csharp
// ✅ 在 Host 构建之前配置——正确位置
var builder = Host.CreateApplicationBuilder(args);

// 配置（在 Build 之前）
builder.Configuration.AddJsonFile("custom.json", optional: false);

// DI 注册（在 Build 之前）
builder.Services.AddSingleton<IMyService, MyService>();

// 构建（此时配置和 DI 已冻结）
using var host = builder.Build();

// ❌ 不要在 Build 之后修改配置
var host2 = builder.Build();
builder.Configuration.AddJsonFile("too-late.json"); // 无效！
```

## BackgroundService 规范

```csharp
// ✅ 标准 BackgroundService 模板
public sealed class DataSyncWorker(
    ILogger<DataSyncWorker> logger,
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("DataSyncWorker starting");

        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                using var scope = scopeFactory.CreateScope();
                var syncService = scope.ServiceProvider
                    .GetRequiredService<IDataSyncService>();

                await syncService.SyncAsync(stoppingToken);

                // 等待下一次执行
                await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
            logger.LogInformation("DataSyncWorker stopping gracefully");
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "DataSyncWorker encountered an error");
            throw; // 让 Host 决定是否重启
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        logger.LogInformation("DataSyncWorker stopping");
        await base.StopAsync(cancellationToken);
    }
}
```

### Timed Background Service

```csharp
// ✅ 定时执行 + 优雅停机
public sealed class TimedHostedService(
    ILogger<TimedHostedService> logger,
    IServiceScopeFactory scopeFactory) : BackgroundService
{
    private readonly PeriodicTimer _timer = new(TimeSpan.FromHours(1));

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (await _timer.WaitForNextTickAsync(stoppingToken))
        {
            using var scope = scopeFactory.CreateScope();
            var cleanup = scope.ServiceProvider.GetRequiredService<ICleanupService>();
            await cleanup.RunAsync(stoppingToken);
        }
    }

    public override Task StopAsync(CancellationToken cancellationToken)
    {
        _timer.Dispose();
        return base.StopAsync(cancellationToken);
    }
}
```

### Queued Background Service

```csharp
// ✅ 基于通道的后台处理
public sealed class BackgroundTaskQueue : IBackgroundTaskQueue
{
    private readonly Channel<WorkItem> _queue = Channel.CreateBounded<WorkItem>(
        new BoundedChannelOptions(100) { FullMode = BoundedChannelFullMode.Wait });

    public ValueTask QueueAsync(Func<CancellationToken, Task> workItem) =>
        _queue.Writer.WriteAsync(new WorkItem(workItem));

    public ValueTask<WorkItem> DequeueAsync(CancellationToken ct) =>
        _queue.Reader.ReadAsync(ct);
}

public sealed class QueueProcessor(
    IBackgroundTaskQueue queue,
    ILogger<QueueProcessor> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("QueueProcessor running");
        while (!stoppingToken.IsCancellationRequested)
        {
            var workItem = await queue.DequeueAsync(stoppingToken);
            try
            {
                await workItem.Action(stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error processing background work item");
            }
        }
    }
}
```

## 优雅停机

```csharp
// 配置停机超时（默认 5 秒）
builder.Services.Configure<HostOptions>(options =>
{
    options.ShutdownTimeout = TimeSpan.FromSeconds(30);
});

// ✅ 在 BackgroundService 中响应停机
public override async Task StopAsync(CancellationToken cancellationToken)
{
    logger.LogInformation("Cleaning up resources...");
    // 执行清理：关闭连接、刷写缓存
    await _repository.FlushAsync(cancellationToken);
    await base.StopAsync(cancellationToken);
}
```

## Host 事件（IHostApplicationLifetime）

```csharp
var app = builder.Build();

var lifetime = app.Services.GetRequiredService<IHostApplicationLifetime>();

lifetime.ApplicationStarted.Register(() =>
    Console.WriteLine("Application started"));

lifetime.ApplicationStopping.Register(() =>
    Console.WriteLine("Application stopping — clean up now"));

lifetime.ApplicationStopped.Register(() =>
    Console.WriteLine("Application stopped"));
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 裸建 ServiceProvider | 跳过 Host 管线，丢失日志/配置 | `Host.CreateApplicationBuilder` |
| BackgroundService 注入 Scoped | 提升为 Singleton，DbContext 错乱 | `IServiceScopeFactory` + 手动 Scope |
| 同步阻塞 `host.Run()` | 无法异步清理 | `await host.RunAsync()` |
| 在 ExecuteAsync 忽略 stoppingToken | 无法优雅停机 | 所有 async 调用传 stoppingToken |
| 启动时做耗时同步操作 | 阻塞 Host 启动 | 异步初始化或延迟到首次请求 |
