# 资源管理指南

> .NET 中持有非托管资源（文件句柄、网络连接、数据库连接、互斥量等）的对象必须正确释放。
> 错误的资源管理导致内存泄漏、文件锁定、连接池耗尽。

---

## 1. 核心原则

```
谁创建，谁释放。
谁持有，谁负责。
异常路径也要释放。
```

- 实现了 `IDisposable` 的对象必须被释放
- 实现了 `IAsyncDisposable` 的对象必须被异步释放
- 释放必须是异常安全的（try-finally 或 using）

---

## 2. using 声明（推荐语法，C# 8+）

```csharp
// ✅ using 声明（作用域到代码块结束，自动释放）
using var stream = File.OpenRead("data.bin");
using var reader = new StreamReader(stream);
var content = await reader.ReadToEndAsync();
// stream 和 reader 在方法结束时自动释放

// ✅ 异步资源用 await using
await using var connection = new SqlConnection(connStr);
await connection.OpenAsync(ct);
```

```csharp
// ❌ 旧式 using 语句（多一层缩进，无额外好处）
using (var stream = File.OpenRead("data.bin"))
{
    using (var reader = new StreamReader(stream))
    {
        var content = reader.ReadToEnd();
    }
}
```

**规则：** 新项目统一用 `using` 声明（无括号版），不用旧式 `using` 语句。

---

## 3. 实现 IDisposable

### 仅管理托管资源（最常见场景）

```csharp
// ✅ 简单场景：只持有其他 IDisposable 对象
public class CsvExporter : IDisposable
{
    private readonly StreamWriter _writer;
    private bool _disposed;

    public CsvExporter(string path)
    {
        _writer = new StreamWriter(path);
    }

    public void Export(IEnumerable<Record> records)
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        // ... 写入逻辑
    }

    public void Dispose()
    {
        if (!_disposed)
        {
            _writer.Dispose();
            _disposed = true;
        }
    }
}
```

### 管理非托管资源（完整 Dispose Pattern）

```csharp
// ✅ 完整模式：持有非托管资源（SafeHandle 优先）
public class NativeResourceWrapper : IDisposable
{
    private SafeHandle _handle = new SafeFileHandle(IntPtr.Zero, true);
    private bool _disposed;

    public void DoWork()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);
        // 使用 _handle
    }

    public void Dispose()
    {
        Dispose(disposing: true);
        GC.SuppressFinalization(this);
    }

    protected virtual void Dispose(bool disposing)
    {
        if (!_disposed)
        {
            if (disposing)
            {
                // 释放托管资源
                _handle.Dispose();
            }
            // 释放非托管资源（通过 SafeHandle 自动处理）
            _disposed = true;
        }
    }

    ~NativeResourceWrapper()
    {
        Dispose(disposing: false);
    }
}
```

### 规则
- **优先用 `SafeHandle`** 包装非托管资源（自动处理 finalizer 线程安全）
- `Dispose()` 中调用 `GC.SuppressFinalize(this)` 避免 finalizer 运行
- `Dispose` 方法必须幂等（多次调用不报错）
- 释放后访问抛 `ObjectDisposedException`
- **不要** 在 struct 中实现 `IDisposable`（using 对值类型语义不一致）

---

## 4. 实现 IAsyncDisposable

```csharp
// ✅ 异步资源释放
public class AsyncFileWriter : IAsyncDisposable
{
    private readonly Stream _stream;
    private bool _disposed;

    public AsyncFileWriter(string path)
    {
        _stream = new FileStream(path, FileMode.Create, FileAccess.Write, 
            FileShare.None, bufferSize: 4096, useAsync: true);
    }

    public async ValueTask DisposeAsync()
    {
        if (!_disposed)
        {
            await _stream.FlushAsync();
            _stream.Dispose();
            _disposed = true;
        }
    }
}

// ✅ 同时支持同步和异步释放
public class DualDisposable : IDisposable, IAsyncDisposable
{
    public void Dispose() => Cleanup();
    public ValueTask DisposeAsync() { Cleanup(); return ValueTask.CompletedTask; }
    private void Cleanup() { /* ... */ }
}
```

---

## 5. 常见资源类型与最佳实践

### 数据库连接
```csharp
// ✅ 最短生命周期原则：用完即释放
public async Task<User?> GetUserAsync(int id, CancellationToken ct)
{
    await using var connection = new SqlConnection(_connStr);
    await connection.OpenAsync(ct);
    return await connection.QuerySingleOrDefaultAsync<User>(
        "SELECT * FROM Users WHERE Id = @Id", new { Id = id });
    // connection 自动关闭并归还连接池
}

// ❌ 长生命周期持有连接
public class UserRepository
{
    private readonly SqlConnection _conn; // 连接独占，并发问题
}
```

### HttpClient
```csharp
// ✅ 用 IHttpClientFactory（自动管理连接池、DNS 轮转）
services.AddHttpClient<IMyApi, MyApiClient>(client =>
{
    client.BaseAddress = new Uri("https://api.example.com");
    client.Timeout = TimeSpan.FromSeconds(30);
});

// ❌ 每次 new HttpClient（端口耗尽）
var client = new HttpClient();
```

### FileStream
```csharp
// ✅ using 声明 + async
await using var stream = File.OpenRead(path);
await using var reader = new StreamReader(stream);
return await reader.ReadToEndAsync();

// ✅ 写入场景指定 FileOptions.Asynchronous
await using var writeStream = new FileStream(path, FileMode.Create, 
    FileAccess.Write, FileShare.None, 4096, FileOptions.Asynchronous);
```

### 锁（Monitor / SemaphoreSlim）
```csharp
// ✅ SemaphoreSlim 的异步等待
private readonly SemaphoreSlim _semaphore = new(1, 1);

public async Task<Resource> AccessAsync(CancellationToken ct)
{
    await _semaphore.WaitAsync(ct);
    try
    {
        return await DoWorkAsync(ct);
    }
    finally
    {
        _semaphore.Release();
    }
}

// ✅ lock 语句（同步场景）
private readonly object _lock = new();
public void Update()
{
    lock (_lock)
    {
        _sharedState++;
    }
}
```

---

## 6. 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|----------|
| 不调用 Dispose | 资源泄漏（文件锁定、连接池耗尽） | `using` 声明 |
| 在 using 块外使用已释放对象 | `ObjectDisposedException` | 延长 using 作用域 |
| 在 finalizer 中访问托管对象 | finalizer 顺序不确定 | finalizer 只释放非托管 |
| 构造函数中获取资源后异常 | 已获取的资源泄漏 | 用 factory method + try-catch |
| 用 `GC.Collect()` 代替 Dispose | 不可控、性能差 | 显式 Dispose |
| 忘记 `SuppressFinalize` | 对象进 finalizer 队列，延迟回收 | Dispose 中必须调用 |
