# 异步与并发编程指南

> C# 的 async/await 是最高频出错领域之一。本文覆盖正确的异步模式、常见陷阱、并发安全。

---

## 1. async/await 基础规范

### 方法签名
```csharp
// ✅ 公开异步方法：返回 Task 或 Task<T>
public async Task<User?> GetUserAsync(int id, CancellationToken ct = default) { }

// ✅ 高吞吐底层 API：返回 ValueTask<T>（避免 Task 分配）
public ValueTask<int> ReadByteAsync() { }

// ✅ 事件处理器允许 async void（唯一例外）
button.Click += async (s, e) => await SaveAsync();

// ❌ 其他场景禁止 async void
public async void DoWorkAsync() { } // 调用方无法 await，异常会崩溃
```

### 命名规则
- 异步方法名以 `Async` 结尾：`GetUserAsync`、`SaveOrderAsync`
- `IAsyncEnumerable<T>` 方法可省略 `Async` 后缀（上下文已明确）

---

## 2. 死锁陷阱（最重要的规则）

### 绝对禁止的阻塞调用
```csharp
// ❌ .Result — 可能死锁（SynchronizationContext）
var user = GetUserAsync(1).Result;

// ❌ .Wait() — 同上
GetUserAsync(1).Wait();

// ❌ .GetAwaiter().GetResult() — 同上（虽然能传播原始异常）
var user = GetUserAsync(1).GetAwaiter().GetResult();

// ✅ 用 await
var user = await GetUserAsync(1, ct);

// ✅ 如果确实无法 async（Main 方法除外），用 async 包装
static async Task Main(string[] args)
{
    await RunAsync();
}
```

### 为什么死锁？
```
// ASP.NET Core 无 SynchronizationContext，不会死锁，但仍禁止阻塞：
// 1. 线程池饥饿（占住线程等异步完成）
// 2. 性能损失（异步变同步，失去异步的全部优势）
// 3. 不可组合（调用链无法并发）
```

---

## 3. CancellationToken

### 必须传递的场景
```csharp
// ✅ 公开 API 必须接受 CancellationToken（默认值 default）
public async Task<User?> GetUserAsync(int id, CancellationToken ct = default)
{
    // ✅ 传递给所有下游异步调用
    var user = await _repo.FindAsync(id, ct);
    var orders = await _orderService.GetByUserIdAsync(user.Id, ct);
    return user;
}

// ✅ 长时间 CPU 计算中定期检查
public async Task ProcessAsync(CancellationToken ct)
{
    foreach (var item in items)
    {
        ct.ThrowIfCancellationRequested(); // 或 if (ct.IsCancellationRequested) break;
        await ProcessItemAsync(item, ct);
    }
}
```

### 链接与超时
```csharp
// ✅ 超时控制
using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(30));
await DownloadAsync(url, cts.Token);

// ✅ 链接多个 token
using var linked = CancellationTokenSource.CreateLinkedTokenSource(parentToken, shutdownToken);
await DoWorkAsync(linked.Token);
```

### 规则
- **MD22**: CancellationToken 必须传递给所有下游异步调用，不能"吞掉"
- 不要检查 `ct.IsCancellationRequested` 后默默返回（调用方以为成功）
- 取消时抛 `OperationCanceledException`（`ThrowIfCancellationRequested` 自动抛）

---

## 4. 异常处理

### async 方法的异常会包裹在 Task 中
```csharp
// ✅ 用 try-catch 在 await 处捕获
try
{
    await GetUserAsync(id, ct);
}
catch (HttpRequestException ex)
{
    _logger.LogWarning(ex, "Failed to get user {Id}", id);
}

// ❌ fire-and-forget 的异常会丢失
_ = DoWorkAsync(); // 异常被吞掉！
```

### fire-and-forget 的正确做法
```csharp
// ✅ 如果确实不需要等待，至少记录异常
_ = DoWorkAsync().ContinueWith(t =>
{
    if (t.IsFaulted) _logger.LogError(t.Exception, "Background work failed");
}, TaskContinuationOptions.OnlyOnFaulted);

// ✅ 更好的方式：用 BackgroundService / IHostedService
public class CleanupWorker : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await DoCleanupAsync(stoppingToken); }
            catch (Exception ex) { _logger.LogError(ex, "Cleanup failed"); }
            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }
}
```

---

## 5. 并发模式

### 并行执行多个异步操作
```csharp
// ✅ Task.WhenAll — 并发执行，等待全部完成
var (user, orders, settings) = await (
    GetUserAsync(id, ct),
    GetOrdersAsync(id, ct),
    GetSettingsAsync(ct)
);
// 等价于：
var userTask = GetUserAsync(id, ct);
var ordersTask = GetOrdersAsync(id, ct);
var settingsTask = GetSettingsAsync(ct);
await Task.WhenAll(userTask, ordersTask, settingsTask);
var user = userTask.Result; // 此时已完成，Result 不阻塞

// ✅ 需要取消其他任务时用 Task.WhenAny
var completed = await Task.WhenAny(task1, task2);
```

```csharp
// ❌ 串行执行（浪费时间）
var user = await GetUserAsync(id, ct);     // 200ms
var orders = await GetOrdersAsync(id, ct); // 300ms（等 user 完成后才开始）
// 总计 500ms

// ✅ 并发执行
var userTask = GetUserAsync(id, ct);
var ordersTask = GetOrdersAsync(id, ct);
await Task.WhenAll(userTask, ordersTask);
// 总计 300ms（取最慢的）
```

### Parallel.ForEachAsync（.NET 6+）
```csharp
// ✅ 并发处理集合，控制并发度
await Parallel.ForEachAsync(items, new ParallelOptions
{
    MaxDegreeOfParallelism = 10,
    CancellationToken = ct
}, async (item, token) =>
{
    await ProcessAsync(item, token);
});
```

---

## 6. 线程安全

### 静态状态
```csharp
// ✅ 用 ConcurrentDictionary 替代 lock + Dictionary
private static readonly ConcurrentDictionary<string, CacheEntry> _cache = new();

// ✅ Lazy<T> 线程安全的延迟初始化
private static readonly Lazy<ExpensiveService> _service = new(() => new ExpensiveService());

// ✅ Interlocked 原子操作
private int _count;
public void Increment() => Interlocked.Increment(ref _count);
```

### 单例与 DI
```csharp
// ✅ ASP.NET Core 中 Scoped/Transient service 不要注入到 Singleton
// 会导致 Captive Dependency（Scoped 被 Singleton 持有，永远不释放）

// ❌ Singleton 注入 Scoped
services.AddSingleton<OrderProcessor>(); // 依赖 IUserContext（Scoped）

// ✅ 用 IServiceScopeFactory 按需创建 scope
public class OrderProcessor
{
    public async Task ProcessAsync(IServiceScopeFactory scopeFactory)
    {
        using var scope = scopeFactory.CreateScope();
        var userContext = scope.ServiceProvider.GetRequiredService<IUserContext>();
    }
}
```

---

## 7. IAsyncDisposable（.NET Core 3.0+）

```csharp
// ✅ 异步资源释放
public class DatabaseSession : IAsyncDisposable
{
    private readonly DbConnection _connection;
    
    public async ValueTask DisposeAsync()
    {
        await _connection.CloseAsync();
        _connection.Dispose();
    }
}

// ✅ 使用 await using
await using var session = new DatabaseSession(connStr);
await session.QueryAsync(sql, ct);
// 自动调用 DisposeAsync
```

---

## 8. 常见反模式

| 反模式 | 问题 | 正确做法 |
|--------|------|----------|
| `async void`（非事件处理器） | 异常无法捕获 | 返回 `Task` |
| `.Result` / `.Wait()` | 死锁、线程饥饿 | `await` |
| `Task.Run` 包装已有异步方法 | 多余线程切换 | 直接 `await` |
| 不传 CancellationToken | 无法取消，资源浪费 | 始终传递 |
| fire-and-forget `_ = Method()` | 异常丢失 | 用 BackgroundService |
| `async` 方法无 `await` | 同步执行，编译器警告 | 要么加 await，要么去掉 async |
| 在 async 路径用 `Thread.Sleep` | 阻塞线程 | `await Task.Delay` |


---

# 线程同步与内存模型深度指南

## volatile 与内存屏障

> CLR 内存模型允许编译器和 CPU 重排指令——多线程共享状态时必须用 volatile 或 Interlocked 阻止重排。

### 问题场景

```csharp
// ❌ 没有内存屏障：线程可能永远循环
internal static class BadExample
{
    private static bool _stop = false;

    public static void Main()
    {
        var t = new Thread(Worker);
        t.Start();
        Thread.Sleep(5000);
        _stop = true;         // 另一个线程可能看不到这个写入
        t.Join();             // 可能永远不返回！
    }

    private static void Worker(object? o)
    {
        int x = 0;
        while (!_stop) x++;   // JIT 可能将 _stop 缓存到寄存器
        Console.WriteLine($"Stopped at {x}");
    }
}
```

```csharp
// ✅ 使用 volatile 强制每次都从内存读取
private static volatile bool _stop = false;

// ✅ 替代方案：使用 Interlocked（更强的内存屏障）
private static int _stop = 0;
// 读取：Volatile.Read(ref _stop) != 0
// 写入：Interlocked.Exchange(ref _stop, 1)
```

### 内存屏障类型

| 屏障类型 | 效果 | 对应 C# 语法 |
|----------|------|-------------|
| 编译器屏障 | 阻止编译器跨屏障重排 | `volatile` 字段 |
| 获取屏障（Acquire） | 后续读写不重排到屏障之前 | `Volatile.Read`、`Interlocked` 读操作 |
| 释放屏障（Release） | 之前的读写不重排到屏障之后 | `Volatile.Write`、`Interlocked` 写操作 |
| 完全屏障（Full） | 两侧都不重排 | `Thread.MemoryBarrier()`、`lock`、`Interlocked.Exchange` |

### 规则
- 多线程共享的标志位必须标记 `volatile` 或使用 `Volatile.Read/Write`
- 64 位类型（`long`、`double`）的读写不是原子的——用 `Interlocked.Read(ref long)`
- `volatile` 只适用于简单类型（`bool`、`int`、引用类型等），不适用于 `struct`

## Interlocked 操作的使用场景

> `Interlocked` 提供原子性的读-改-写操作，无需获取锁。

```csharp
// ✅ 线程安全计数器（无锁）
private int _count;
public void Increment() => Interlocked.Increment(ref _count);
public int Count => Volatile.Read(ref _count);

// ✅ 原子交换（CAS - Compare and Swap 模式）
private object? _sharedResource;
public void TryUpdate(object? newValue)
{
    Interlocked.CompareExchange(ref _sharedResource, newValue, expectedValue: null);
}

// ✅ 发布-订阅模式的无锁实现
private static EventHandler? _handlers;
public static void AddHandler(EventHandler handler)
{
    EventHandler oldHandler;
    EventHandler newHandler;
    do
    {
        oldHandler = Volatile.Read(ref _handlers);
        newHandler = (EventHandler?)Delegate.Combine(oldHandler, handler);
    } while (Interlocked.CompareExchange(ref _handlers, newHandler, oldHandler) != oldHandler);
}

// ❌ 非原子的"读-改-写"
_count++;  // 编译为：读 _count → 加 1 → 写 _count（三步非原子！）
```

### Interlocked 方法速查

| 方法 | 用途 |
|------|------|
| `Increment/Decrement` | 原子加减 |
| `Exchange` | 原子交换值 |
| `CompareExchange` | CAS（原子比较并交换） |
| `Add` | 原子加法（支持任意增量） |
| `Read` | 原子读取 64 位值（`long`/`double`） |

## 线程同步决策树

> 同步原语选错会导致性能瓶颈或死锁。按竞争程度从低到高选择。

```
需要线程同步吗？
  └─ 不需要（无共享状态 / 只读共享） → 无需同步
  └─ 需要 ↓
竞争程度如何？
  ├─ 极低（几乎不同时访问）
  │   └─ lock (Monitor) ← 最常用，混合锁
  ├─ 低（偶尔竞争）
  │   └─ lock 或 SpinLock（短临界区）
  ├─ 中（频繁读写）
  │   └─ ReaderWriterLockSlim（读多写少）
  │   └─ ConcurrentDictionary（字典场景）
  └─ 高（极密集）
      └─ Interlocked（无锁算法）
      └─ 重新设计为无共享状态

需要跨进程同步？
  └─ 是 → Mutex / Semaphore / EventWaitHandle（内核模式）
  └─ 否 → 继续上面的决策
```

### 同步原语性能对比

| 原语 | 无竞争成本 | 有竞争成本 | 场景 |
|------|-----------|-----------|------|
| 无锁（`Interlocked`） | ~8ns | ~69ns | 计数器、标志位 |
| `lock` / `Monitor` | ~20ns | ~164ns | 通用临界区 |
| `SpinLock` | ~20ns | ~164ns | 极短临界区、避免 GC |
| `SemaphoreSlim` | ~25ns | ~200ns | 限流、异步等待 |
| `ReaderWriterLockSlim` | ~30ns | ~500ns | 读多写少 |
| `Mutex`（内核） | ~200ns | ~8800ns | 跨进程互斥 |

## ThreadPool 调优参数

```csharp
// ✅ 查看当前 ThreadPool 配置
ThreadPool.GetMinThreads(out int workerMin, out int ioMin);
ThreadPool.GetMaxThreads(out int workerMax, out int ioMax);
// 通常：workerMin = CPU 核心数，workerMax = 数千

// ✅ 设置最小线程数（预热线程池，避免突发请求时线程创建延迟）
// 仅在确认线程池饥饿导致延迟时调整
ThreadPool.SetMinThreads(workerMin: 64, ioMin: 64);

// ❌ 不要设置过大的最小线程数（浪费内存、增加上下文切换）
ThreadPool.SetMinThreads(workerMin: 1000, ioMin: 1000);

// ✅ 查看线程池工作状态
ThreadPool.GetAvailableThreads(out int workerAvail, out int ioAvail);
// workerAvail = workerMax - 当前使用中的工作线程数
```

### ThreadPool 饥饿的识别与解决

| 症状 | 原因 | 解决方案 |
|------|------|---------|
| 请求延迟突增 | 线程池线程全部阻塞在 I/O 上 | 改用 `async/await` 替代同步阻塞 |
| `ThreadPool` 队列增长 | 任务提交速率 > 处理速率 | 增加 `MinThreads`（临时） |
| CPU 利用率低但延迟高 | 线程同步导致阻塞 | 减少锁粒度、用 `async` 替代 |

### 规则
- 90% 的情况不需要手动调优 ThreadPool——先确保代码是真正异步的
- 只在性能测试中发现线程池饥饿时才调整 `MinThreads`
- `Task.Run` 用于 CPU 密集型任务；I/O 密集型直接用 `async` 方法
- 长时间运行任务用 `TaskCreationOptions.LongRunning`（创建专用线程，不占线程池）
