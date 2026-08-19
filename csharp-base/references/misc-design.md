# Miscellaneous Design (AV1200)

| Rule | Guideline |
|------|-----------|
| [AV1200](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1200) | Throw exceptions rather than returning status values or error codes. |
| [AV1202](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1202) | Provide a rich, meaningful exception message that explains the cause and how to avoid it. |
| [AV1205](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1205) | Throw the most specific exception type appropriate (e.g. `ArgumentNullException` over plain `ArgumentException`). |
| [AV1210](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1210) | Don't swallow errors by catching `Exception`; only do so at top-level handlers for logging or graceful shutdown. |
| [AV1215](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1215) | Handle exceptions correctly in asynchronous code; understand how `async`/`await` propagates exceptions. |
| [AV1225](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1225) | Use a `protected virtual OnXxx` method to raise each event so derived classes can intercept or suppress it. |
| [AV1235](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1235) | Never pass `null` as the `sender` argument when raising an event; pass `EventArgs.Empty` instead of `null` args. |
| [AV1240](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1240) | Use generic constraints (`where`) instead of casting to/from `object` in generic code. |
| [AV1250](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1250) | Materialize LINQ results before returning them from a method (call `ToList()` or `ToArray()`). |
| [AV1251](https://csharpcodingguidelines.com/misc-design-guidelines/#AV1251) | Don't use `this.` or `base.` prefixes unless required to disambiguate. |


---

# 委托深度指南

> 委托是 CLR 中回调机制的核心——类型安全的方法引用。理解委托链、协变/逆变是编写高质量事件系统的基础。

## 委托的本质

> `delegate` 声明编译后，CLR 实际生成一个继承自 `MulticastDelegate` 的密封类，包含 `Invoke`、`BeginInvoke`、`EndInvoke` 三个方法。

```csharp
// 声明委托
public delegate void Feedback(int value);

// 编译器实际生成：
internal sealed class Feedback : System.MulticastDelegate
{
    public Feedback(object? @object, IntPtr method); // 构造器
    public void Invoke(int value);                   // 同步调用
    public IAsyncResult BeginInvoke(int value, AsyncCallback cb, object? @object);
    public void EndInvoke(IAsyncResult result);
}
```

## 委托链（Multicast）

> 委托的 `+=` 和 `-=` 操作底层调用 `Delegate.Combine` / `Delegate.Remove`，实现多播委托链。

```csharp
// ✅ 委托链：一个委托调用多个方法
Feedback fb = null;
fb += FeedbackToConsole;  // Delegate.Combine
fb += FeedbackToMsgBox;
fb += FeedbackToFile;
fb(42); // 依次调用三个方法

// ⚠️ 委托链的返回值问题：只返回最后一个委托的返回值
// 其他返回值被丢弃
public delegate int Calculator(int a, int b);

Calculator calc = null;
calc += (a, b) => a + b;  // 返回 a+b
calc += (a, b) => a * b;  // 返回 a*b
int result = calc(3, 4);   // result = 12（只有最后一个返回值）

// ✅ 如果需要收集所有返回值，用 GetInvocationList
Calculator calc2 = null;
calc2 += (a, b) => a + b;
calc2 += (a, b) => a * b;
foreach (Calculator c in calc2.GetInvocationList())
{
    int r = c(3, 4);
    Console.WriteLine(r); // 输出 7 和 12
}
```

### 委托链的异常处理

```csharp
// ❌ 链中一个方法抛异常，后续方法不执行
Feedback fb = null;
fb += Method1; // 正常
fb += Method2; // 抛异常 → Method3 不执行！
fb += Method3;

try { fb(42); }
catch (Exception) { /* Method2 抛异常，Method3 被跳过 */ }

// ✅ 安全调用委托链（逐个调用，一个失败不影响其他）
Feedback fb2 = null;
fb2 += Method1;
fb2 += Method2;
fb2 += Method3;

if (fb2 != null)
{
    foreach (Feedback handler in fb2.GetInvocationList())
    {
        try { handler(42); }
        catch (Exception ex) { _logger.LogError(ex, "Handler failed"); }
    }
}
```

## 协变与逆变

> C# 和 CLR 允许将方法绑定到签名不完全一致的委托——返回值协变、参数逆变。

```csharp
// ✅ 协变：方法返回值是委托返回类型的派生类型
delegate object FileOpener(FileStream fs);
FileOpener opener = (Stream s) => s.Name;
// 返回 String（派生自 Object）→ 协变 ✅
// 参数 Stream（FileStream 的基类）→ 逆变 ✅

// ⚠️ 仅引用类型支持协变/逆变
delegate object ValueOpener(FileStream fs);
// ❌ 值类型不支持
// ValueOpener op = (Stream s) => 42; // Int32 是值类型，不能协变
```

### 接口协变与逆变

```csharp
// ✅ 协变接口（out）：只能作为返回值
IEnumerable<out T>：
IEnumerable<string> strings = GetStrings();
IEnumerable<object> objects = strings; // string → object 协变 ✅

// ✅ 逆变接口（in）：只能作为参数
IComparer<in T>：
IComparer<object> objComparer = GetObjectComparer();
IComparer<string> strComparer = objComparer; // object → string 逆变 ✅
```

## 事件的设计规范

> 事件是委托的特殊用法——限制外部只能 `+=`/`-=`，不能直接赋值或调用。

### EventHandler<T> 标准模式

```csharp
// ✅ 标准事件模式（.NET 推荐）
public class OrderService
{
    // 1. 定义事件参数类型（继承 EventArgs）
    public sealed class OrderPlacedEventArgs : EventArgs
    {
        public Guid OrderId { get; }
        public decimal Total { get; }
        public DateTime PlacedAt { get; }

        public OrderPlacedEventArgs(Guid orderId, decimal total)
        {
            OrderId = orderId;
            Total = total;
            PlacedAt = DateTime.UtcNow;
        }
    }

    // 2. 声明事件（用 EventHandler<T>）
    public event EventHandler<OrderPlacedEventArgs>? OrderPlaced;

    // 3. 提供 protected virtual 触发方法（允许子类重写）
    protected virtual void OnOrderPlaced(OrderPlacedEventArgs e)
    {
        OrderPlaced?.Invoke(this, e);
    }

    // 4. 业务方法中触发事件
    public void PlaceOrder(Guid orderId, decimal total)
    {
        // ... 业务逻辑 ...
        OnOrderPlaced(new OrderPlacedEventArgs(orderId, total));
    }
}
```

### 事件设计规则

| 规则 | 说明 |
|------|------|
| 事件参数继承 `EventArgs` | 空事件用 `EventArgs.Empty`，不要传 `null` |
| 使用 `EventHandler<TEventArgs>` | 不要自定义委托类型 |
| 事件名用动词/动名词 | `OrderPlaced`、`DataChanged`，不要 `OnOrderPlaced`（`On` 前缀用于触发方法） |
| `sender` 参数为事件发布者 | 不要传 `null`（除非是静态事件） |
| 事件字段用 `?` 标注可空 | 无订阅者时为 `null` |
| 用 `?.Invoke()` 触发 | 线程安全（原子性 null 检查） |

### 弱事件模式

> 事件订阅阻止对象被 GC 回收——发布者持有订阅者的强引用。

```csharp
// ❌ 问题：订阅者永远无法被 GC（发布者持有引用）
var service = new OrderService();
service.OrderPlaced += (s, e) => ProcessOrder(e); // 如果 service 是静态/长寿命的
// subscriber 永远存活

// ✅ 方案 1：使用 WeakEventManager（WPF 内置）
// ✅ 方案 2：手动取消订阅（在 Dispose 中 -=）
// ✅ 方案 3：使用弱引用委托包装器
public sealed class WeakEventHandler<TEventArgs> where TEventArgs : EventArgs
{
    private readonly WeakReference<EventHandler<TEventArgs>> _weakRef;

    public WeakEventHandler(EventHandler<TEventArgs> handler)
    {
        _weakRef = new WeakReference<EventHandler<TEventArgs>>(handler);
    }

    public void Invoke(object? sender, TEventArgs e)
    {
        if (_weakRef.TryGetTarget(out var handler))
            handler(sender, e);
    }
}
```

### 规则
- 事件触发用 `?.Invoke(sender, args)` 模式
- 自定义 EventArgs 的构造函数设置必要数据
- 长寿命发布者 + 短寿命订阅者必须用弱事件模式或手动取消订阅
- 触发方法命名为 `OnXxx`，设为 `protected virtual`（可扩展）
