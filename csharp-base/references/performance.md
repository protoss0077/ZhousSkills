# Performance (AV1800)

| Rule | Guideline |
|------|-----------|
| [AV1800](https://csharpcodingguidelines.com/performance-guidelines/#AV1800) | Use `Any()` instead of `Count()` to check whether an `IEnumerable<T>` is empty. |
| [AV1820](https://csharpcodingguidelines.com/performance-guidelines/#AV1820) | Use `async`/`await` only for I/O-bound work; it does not run code on a thread-pool thread by itself. |
| [AV1825](https://csharpcodingguidelines.com/performance-guidelines/#AV1825) | Use `Task.Run` for CPU-bound work; use `TaskCreationOptions.LongRunning` for long-running background operations. |
| [AV1830](https://csharpcodingguidelines.com/performance-guidelines/#AV1830) | Don't block on async code with `.Wait()` or `.Result`; it can deadlock. |
| [AV1835](https://csharpcodingguidelines.com/performance-guidelines/#AV1835) | Blocking on a `Task` in UI frameworks (WPF, WinForms) causes deadlocks because of the single-threaded sync context. |
| [AV1840](https://csharpcodingguidelines.com/performance-guidelines/#AV1840) | Await `ValueTask`/`ValueTask<T>` directly and exactly once, or call `.AsTask()` to get a reusable `Task`. |


---

# 集合选型指南

> 选错集合类型是性能问题的隐形杀手。根据操作模式选择正确的数据结构。

## 选型速查表

| 操作模式 | 推荐类型 | 关键操作复杂度 |
|----------|----------|---------------|
| 顺序遍历、随机访问 | `List<T>` | 索引 O(1)，插入 O(n) |
| 频繁头部/尾部增删 | `LinkedList<T>` | 头尾 O(1)，索引 O(n) |
| 快速查找（按 Key） | `Dictionary<TKey, TValue>` | 查找/插入 O(1) |
| 去重 + 快速查找 | `HashSet<T>` | 查找/插入 O(1) |
| FIFO 队列 | `Queue<T>` | 入队/出队 O(1) |
| LIFO 栈 | `Stack<T>` | 入栈/出栈 O(1) |
| 有序集合 | `SortedSet<T>` / `SortedList<T>` | 查找 O(log n) |
| 有序字典 | `SortedDictionary<TKey, TValue>` | 按 Key 有序遍历 |
| 高并发场景 | `ConcurrentDictionary<TKey, TValue>` | 线程安全 O(1) |
| 固定大小、值语义 | `Array` / `Span<T>` | 索引 O(1)，零分配 |

## 常见错误

```csharp
// ❌ 用 List<T>.Contains() 做频繁查找（O(n) 遍历）
var validIds = new List<int> { 1, 2, 3, ... }; // 10000 个元素
if (validIds.Contains(id)) { } // 每次 O(n)

// ✅ 用 HashSet<T>（O(1) 查找）
var validIds = new HashSet<int> { 1, 2, 3, ... };
if (validIds.Contains(id)) { } // O(1)

// ❌ 用 Dictionary 但遍历时修改
foreach (var kvp in dict)
{
    if (kvp.Value < 0) dict.Remove(kvp.Key); // InvalidOperationException!
}

// ✅ 先收集要删除的 Key，再统一删除
var keysToRemove = dict.Where(kvp => kvp.Value < 0).Select(kvp => kvp.Key).ToList();
foreach (var key in keysToRemove) dict.Remove(key);

// ✅ 或用 .ToList() 快照
foreach (var kvp in dict.ToList())
{
    if (kvp.Value < 0) dict.Remove(kvp.Key);
}
```

## 预分配容量

```csharp
// ✅ 预知大小时传 capacity（避免多次扩容重新分配）
var list = new List<int>(capacity: 10000);
var dict = new Dictionary<string, int>(capacity: 500);

// ❌ 不指定容量（默认 0/4，多次扩容）
var list = new List<int>(); // 从 0 开始，反复扩容
```

---

# LINQ 最佳实践

## 常用规则

```csharp
// ✅ 检查集合非空：用 Any() 而非 Count() > 0
if (items.Any()) { }        // O(1)，底层直接检查
if (items.Count() > 0) { } // O(n)，遍历全部元素

// ✅ 取第一个元素：用 FirstOrDefault() 而非 Where().First()
var user = users.FirstOrDefault(u => u.Id == id);        // 一次遍历
var user = users.Where(u => u.Id == id).FirstOrDefault(); // 两次遍历（创建中间集合）

// ✅ 投影用 Select，不要用 select into
var names = users.Select(u => u.Name);

// ✅ 多个条件用 Where 链式调用（或合并为一个 lambda）
var active = users.Where(u => u.IsActive && u.Age > 18);
```

## 性能陷阱

```csharp
// ❌ 在 LINQ 中做重复计算
var result = items
    .Select(x => ExpensiveCalculation(x))  // 每个元素计算一次
    .Where(x => x > threshold)
    .ToList();

// ✅ 先用 let（查询语法）或中间变量缓存
var result = items
    .Select(x => (Original: x, Computed: ExpensiveCalculation(x)))
    .Where(pair => pair.Computed > threshold)
    .Select(pair => pair.Computed)
    .ToList();
```

```csharp
// ❌ 多次枚举同一个 IEnumerable（可能触发多次查询/计算）
var query = dbContext.Users.Where(u => u.IsActive);
var count = query.Count();      // 第一次查询数据库
var list = query.ToList();      // 第二次查询数据库

// ✅ 物化后复用
var users = dbContext.Users.Where(u => u.IsActive).ToList(); // 一次查询
var count = users.Count;  // 内存操作
var list = users;         // 直接引用
```

```csharp
// ❌ 在 LINQ 中修改外部状态（副作用）
var processed = items.Select(x => { counter++; return Transform(x); }).ToList();

// ✅ 用 foreach 处理副作用
foreach (var item in items)
{
    counter++;
    Process(item);
}
```

## 规则
- `Count()` → 已知大小时直接用 `.Count` 属性（`ICollection<T>`）
- `Any()` 检查非空，不用 `Count() > 0`
- 避免多次枚举同一个 `IEnumerable<T>`
- LINQ 中不做副作用操作（修改外部变量、I/O）
- 复杂查询用查询语法（`from x in ...`），简单链式调用用方法语法

---

# Span<T> 与内存优化

> `Span<T>` 是 .NET 高性能编程的核心类型，允许在不分配内存的情况下操作连续内存块。

## 核心概念

```csharp
// Span<T> 是栈上引用的连续内存切片
// 可以指向：数组、stackalloc 内存、非托管内存、字符串

// ✅ 数组切片（零分配）
int[] arr = [1, 2, 3, 4, 5];
Span<int> slice = arr.AsSpan(1, 3); // 指向 [2, 3, 4]，不分配新数组
slice[0] = 99; // arr[1] 也变成 99

// ✅ stackalloc + Span（栈上分配，方法结束自动释放）
Span<byte> buffer = stackalloc byte[256];
// 比 new byte[256] 快，无 GC 压力

// ✅ 字符串操作（避免 Substring 分配）
ReadOnlySpan<char> name = "Hello, World!".AsSpan();
ReadOnlySpan<char> hello = name.Slice(0, 5); // "Hello"，零分配
```

## 使用场景

```csharp
// ✅ 高性能解析（避免字符串分配）
public static int ParseInt(ReadOnlySpan<char> input)
{
    int result = 0;
    foreach (var c in input)
    {
        if (c < '0' || c > '9') throw new FormatException();
        result = result * 10 + (c - '0');
    }
    return result;
}

// ✅ 文件读取到 Span
using var stream = File.OpenRead("data.bin");
Span<byte> buffer = stackalloc byte[4096];
int bytesRead;
while ((bytesRead = stream.Read(buffer)) > 0)
{
    ProcessData(buffer.Slice(0, bytesRead));
}
```

## 规则
- `Span<T>` 用于性能敏感的热路径，日常业务代码不需要
- `ReadOnlySpan<T>` 用于只读场景（字符串操作、解析）
- 不能用 `Span<T>` 做异步方法的局部变量（不能跨 await）
- `Memory<T>` 是 `Span<T>` 的异步版本（可以跨 await）
- `stackalloc` 只能用于小缓冲区（栈大小有限，默认 1MB）


---

# GC 分代原理与内存管理深度指南

## GC 分代原理（Gen0/1/2/LOH）

> CLR 的 GC 基于三个假设：①新对象活得短，②老对象活得长，③回收部分堆快于回收整个堆。

### 分代结构

| 代 | 说明 | 典型大小 | 回收频率 |
|----|------|---------|---------|
| Gen 0 | 新分配的对象 | ~256KB-数MB（自适应） | 最高（~1ms/次） |
| Gen 1 | Gen 0 的幸存者（缓冲区） | 动态 | 中等 |
| Gen 2 | 长期存活对象 | 动态（可达数百MB） | 最低（可能数百ms） |
| LOH | 大对象堆（≥85KB） | 无上限 | 极少（不压缩！） |

### 对象晋升规则

```
新对象 → Gen 0
Gen 0 GC 存活 → 晋升到 Gen 1
Gen 1 GC 存活 → 晋升到 Gen 2
≥ 85KB 的对象 → 直接分配到 LOH（不压缩）
.NET 4.5.1+：LOH 也支持压缩（需显式启用）
```

```csharp
// ✅ 查看对象所在代
var obj = new object();
Console.WriteLine(GC.GetGeneration(obj)); // 0

// ✅ 强制压缩 LOH（谨慎使用，仅在明确需要时）
GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.OneShotCompacting;
GC.Collect();

// ✅ 监控 GC 状态
Console.WriteLine($"Gen 0 collections: {GC.CollectionCount(0)}");
Console.WriteLine($"Gen 2 collections: {GC.CollectionCount(2)}");
Console.WriteLine($"Total memory: {GC.GetTotalMemory(false) / 1024 / 1024} MB");
Console.WriteLine($"LOH size: {GC.GetGCMemoryInfo().HeapSizeBytes / 1024 / 1024} MB");
```

### 规则
- 减少 Gen 2 GC 是性能优化的核心目标（代价最高）
- 短命对象尽量短命——避免不必要的引用导致对象晋升到 Gen 2
- LOH 上的对象不会被压缩（可能导致内存碎片化），≥85KB 的对象要谨慎分配
- 定期通过 `GC.GetGCMemoryInfo()` 监控内存状况

## 大对象堆（LOH）的特殊处理

```csharp
// ❌ 频繁分配大数组（直接进 LOH，不压缩，造成碎片化）
public byte[] ProcessData(byte[] input)
{
    var buffer = new byte[100_000]; // ≥ 85KB → LOH
    // ... 处理 ...
    return buffer; // 每次调用都在 LOH 上分配
}

// ✅ 方案 1：使用 ArrayPool<T>（复用数组，避免 LOH 分配）
private static readonly ArrayPool<byte> _pool = ArrayPool<byte>.Shared;

public byte[] ProcessData(byte[] input)
{
    var buffer = _pool.Rent(100_000); // 从池中租借
    try
    {
        // ... 处理 ...
        return buffer.ToArray(); // 或返回实际使用的切片
    }
    finally
    {
        _pool.Return(buffer); // 归还池
    }
}

// ✅ 方案 2：使用 GC 压缩 LOH（.NET Core 3.0+）
// 在运行时配置
GCSettings.LargeObjectHeapCompactionMode = GCLargeObjectHeapCompactionMode.OneShotCompacting;
```

## 对象池模式

> 对象池避免频繁创建/销毁高频对象，减少 GC 压力。

### ArrayPool<T>（BCL 内置）

```csharp
// ✅ 标准用法
var pool = ArrayPool<byte>.Shared;
var buffer = pool.Rent(minLength: 4096);
try
{
    // buffer.Length >= 4096（可能更大，是 2 的幂）
    ProcessBuffer(buffer);
}
finally
{
    pool.Return(buffer, clearArray: true); // 敏感数据要 clearArray: true
}

// ✅ 非泛型版本（适合多种类型）
// 使用自定义 ObjectPool<T>
```

### 自定义 ObjectPool<T>

```csharp
// ✅ 使用 Microsoft.Extensions.ObjectPool（NuGet 包）
// 或自己实现简单版本
public sealed class SimplePool<T> where T : class
{
    private readonly ConcurrentBag<T> _items = new();
    private readonly Func<T> _factory;
    private readonly int _maxSize;

    public SimplePool(Func<T> factory, int maxSize = 50)
    {
        _factory = factory;
        _maxSize = maxSize;
    }

    public T Rent()
    {
        return _items.TryTake(out var item) ? item : _factory();
    }

    public void Return(T item)
    {
        if (_items.Count < _maxSize)
            _items.Add(item);
        // 超出池容量则丢弃，等待 GC
    }
}

// ✅ 使用场景：StringBuilder 池化
private static readonly ObjectPool<StringBuilder> _sbPool =
    new DefaultObjectPoolProvider().CreateStringBuilderPool();

public string FormatData(IEnumerable<int> items)
{
    var sb = _sbPool.Get();
    try
    {
        foreach (var item in items)
            sb.Append(item).Append(',');
        return sb.ToString();
    }
    finally
    {
        _sbPool.Return(sb);
    }
}
```

## Finalizer 与 CriticalFinalizerObject

> Finalizer（析构函数）是非确定性资源清理——你不知道它何时执行。关键资源必须用 `IDisposable`。

### Finalizer 的代价

```csharp
// ⚠️ 有 Finalizer 的对象需要至少两次 GC 才能回收
public class BadResource
{
    private IntPtr _handle;

    ~BadResource() // Finalizer：对象进入终结队列，第一次 GC 只标记不释放
    {
        // 第二次 GC 才真正回收内存（如果第一次 GC 后对象被重新引用则更复杂）
        NativeMethods.CloseHandle(_handle);
    }
}

// ✅ 正确做法：IDisposable + finalizer 安全网
public class GoodResource : IDisposable
{
    private IntPtr _handle;
    private bool _disposed;

    public void Dispose()
    {
        Dispose(true);
        GC.SuppressFinalize(this); // 告诉 GC 不需要调用 Finalizer
    }

    protected virtual void Dispose(bool disposing)
    {
        if (_disposed) return;
        if (disposing)
        {
            // 释放托管资源（其他 IDisposable 对象）
        }
        // 释放非托管资源
        NativeMethods.CloseHandle(_handle);
        _disposed = true;
    }

    ~GoodResource() => Dispose(false); // 安全网：如果用户忘记 Dispose
}
```

### CriticalFinalizerObject

```csharp
// ✅ 需要保证在异常/域卸载时也能清理的非托管资源
public sealed class SafeFileHandle : CriticalFinalizerObject, IDisposable
{
    // CriticalFinalizerObject 保证：
    // 1. Finalizer 在普通对象之前执行
    // 2. Finalizer 在 AppDomain 卸载时仍然执行
    // 3. Finalizer 中的代码不会被 Thread.Abort 中断

    // FCL 中所有 SafeHandle 都继承 CriticalFinalizerObject
}
```

### Finalizer 使用原则

| 规则 | 说明 |
|------|------|
| 只在持有非托管资源时实现 Finalizer | 纯托管类型不需要 |
| 实现 Finalizer 必须同时实现 `IDisposable` | Dispose Pattern |
| `Dispose()` 中调用 `GC.SuppressFinalize` | 避免对象进入终结队列 |
| Finalizer 中不访问其他托管对象 | 可能已经被回收 |
| 优先使用 `SafeHandle` 包装非托管资源 | 自动处理 Finalizer 语义 |

### 规则
- 仅包装非托管资源（文件句柄、socket、native 指针）时才需要 Finalizer
- 纯托管类型（只包含其他托管对象引用）永远不写 Finalizer
- Finalizer 中使用 `SafeHandle` 而非 `IntPtr`（自动获得 CriticalFinalizerObject 保证）
- 资源清理优先通过 `IDisposable` + `using`，Finalizer 仅作安全网
