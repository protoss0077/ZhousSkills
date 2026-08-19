# 异常设计指南

> 异常是 CLR 中最重要的错误处理机制。正确的异常设计确保错误可诊断、状态可恢复、调用方可处理。

---

## 异常设计原则

### 异常的定义

> **异常是指成员没有完成其名称所宣称的行动。**

当方法无法完成其语义承诺时，必须抛出异常。返回错误码、设置状态标志等做法违反了这个契约。

```csharp
// ✅ 方法名承诺了行动，失败时抛异常
public void Transfer(Account from, Account to, decimal amount)
{
    if (amount <= 0) throw new ArgumentOutOfRangeException(nameof(amount), "Amount must be positive");
    if (from.Balance < amount) throw new InvalidOperationException("Insufficient funds");
    // ... 执行转账
}

// ❌ 用返回值表示错误（调用方容易忽略）
public bool TryTransfer(Account from, Account to, decimal amount)
{
    if (amount <= 0) return false; // 调用方可能不检查返回值
    // ...
}
```

### 异常基类选型

```
你的异常是否需要携带自定义数据？
  ├─ 否 → 直接使用 FCL 已有异常类型
  │       ArgumentNullException, ArgumentException, InvalidOperationException,
  │       IOException, FormatException, NotSupportedException ...
  └─ 是 ↓
自定义数据是否与现有异常类型语义匹配？
  ├─ 是 → 使用现有异常 + Data 字典附加信息
  └─ 否 ↓
→ 定义自定义异常类（直接继承 System.Exception）
```

### 浅而宽的异常层次结构

```csharp
// ✅ 浅而宽：自定义异常直接继承 Exception
public class ConfigurationException : Exception { }
public class DatabaseException : Exception { }

// ❌ 深而窄：过多层级的继承（难以正确使用 catch）
public class AppException : Exception { }
public class ServiceException : AppException { }
public class DatabaseServiceException : ServiceException { }
public class QueryDatabaseServiceException : DatabaseServiceException { }
```

### 规则
- 自定义异常**直接继承 `System.Exception`**，不要从 `ApplicationException` 或 `SystemException` 派生（两者已被废弃）
- 异常层次结构保持**浅而宽**——基类的主要作用是将大量错误归为一类
- 永远**不要直接抛出 `System.Exception`**——太宽泛，无法精确处理
- 使用 FCL 已有的异常类型优先于自定义异常

---

## 自定义异常类模板

```csharp
// ✅ 标准自定义异常模板
[Serializable]
public sealed class OrderValidationException : Exception
{
    // 自定义数据
    public Guid OrderId { get; }
    public IReadOnlyList<string> ValidationErrors { get; }

    // 构造器 1：仅消息
    public OrderValidationException(string message)
        : base(message)
    {
        ValidationErrors = Array.Empty<string>();
    }

    // 构造器 2：消息 + 内部异常
    public OrderValidationException(string message, Exception innerException)
        : base(message, innerException)
    {
        ValidationErrors = Array.Empty<string>();
    }

    // 构造器 3：消息 + 自定义数据
    public OrderValidationException(string message, Guid orderId, IReadOnlyList<string> errors)
        : base(message)
    {
        OrderId = orderId;
        ValidationErrors = errors;
    }

    // 构造器 4：消息 + 自定义数据 + 内部异常
    public OrderValidationException(string message, Guid orderId,
        IReadOnlyList<string> errors, Exception innerException)
        : base(message, innerException)
    {
        OrderId = orderId;
        ValidationErrors = errors;
    }

    // 构造器 5：序列化（必须实现）
    private OrderValidationException(SerializationInfo info, StreamingContext context)
        : base(info, context)
    {
        OrderId = info.GetGuid(nameof(OrderId));
        ValidationErrors = (IReadOnlyList<string>)info.GetValue(nameof(ValidationErrors), typeof(List<string>))!;
    }

    // 序列化方法（必须实现）
    public override void GetObjectData(SerializationInfo info, StreamingContext context)
    {
        base.GetObjectData(info, context);
        info.AddValue(nameof(OrderId), OrderId);
        info.AddValue(nameof(ValidationErrors), ValidationErrors);
    }
}
```

### 无额外数据的简单自定义异常

```csharp
// ✅ 没有自定义数据时，最简模板
[Serializable]
public sealed class DiskFullException : Exception
{
    public DiskFullException() { }
    public DiskFullException(string message) : base(message) { }
    public DiskFullException(string message, Exception inner) : base(message, inner) { }
    private DiskFullException(SerializationInfo info, StreamingContext context) : base(info, context) { }
}
```

### 异常类的必备要素

| 要素 | 必须？ | 说明 |
|------|--------|------|
| `[Serializable]` | ✅ 推荐 | 支持跨 AppDomain / 序列化 |
| 序列化构造器 | ✅ 推荐 | 跨边界传递异常信息 |
| `GetObjectData` | ✅ 推荐 | 序列化自定义字段 |
| `(string message)` 构造器 | ✅ 必须 | 最常用的构造器 |
| `(string message, Exception inner)` 构造器 | ✅ 必须 | 异常链包装 |
| 自定义数据属性 | 按需 | `public` 只读属性 |

---

## 异常处理策略

### 全局异常处理

```csharp
// ✅ ASP.NET Core 全局异常中间件
public class GlobalExceptionMiddleware : IExceptionFilter
{
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public void OnException(ExceptionContext context)
    {
        _logger.LogError(context.Exception, "Unhandled exception in {Action}",
            context.ActionDescriptor.DisplayName);

        context.Result = new ObjectResult(new
        {
            error = "An unexpected error occurred",
            // 不在生产环境暴露异常详情
        })
        { StatusCode = 500 };

        context.ExceptionHandled = true;
    }
}

// ✅ 控制台应用：未处理异常的全局兜底
AppDomain.CurrentDomain.UnhandledException += (s, e) =>
{
    var ex = (Exception)e.ExceptionObject;
    Log.Fatal(ex, "Fatal unhandled exception");
};

TaskScheduler.UnobservedTaskException += (s, e) =>
{
    Log.Error(e.Exception, "Unobserved task exception");
    e.SetObserved(); // 防止进程终止
};
```

### 局部 vs 全局处理的选型

```
异常能在当前方法/层级处理并恢复吗？
  ├─ 是 → 局部处理（catch 块）
  │       - 记录日志
  │       - 尝试恢复或降级
  │       - 不重新抛出（或抛出新异常）
  └─ 否 ↓
  异常能提供有价值的上下文信息吗？
  ├─ 是 → 包装后重新抛出（throw new XxxException(msg, ex)）
  └─ 否 → 直接让异常向上传播（不 catch）

全局处理器做什么？
  - 记录日志
  - 返回友好的错误响应
  - 确保资源清理
  - 不尝试恢复（状态可能已损坏）
```

### 重新抛出 vs 包装

```csharp
// ✅ 直接重新抛出（保留原始栈帧）
try
{
    _repo.Save(entity);
}
catch (DbException)
{
    _logger.LogWarning("DB operation failed, retrying...");
    throw; // 保留原始异常和栈帧
}

// ✅ 包装异常（添加上下文信息）
try
{
    await _httpClient.SendAsync(request, ct);
}
catch (HttpRequestException ex)
{
    throw new ServiceException($"Failed to call external API: {request.RequestUri}", ex);
}

// ❌ 丢失栈帧的重新抛出
catch (Exception ex)
{
    throw ex; // ❌ CLR 重置起点为这里！丢失原始调用栈
}
```

### 规则
- `throw;`（无参数）保留原始栈帧，`throw ex;` 丢失栈帧
- 包装异常时始终传入原始异常作为 `innerException`
- 不要在不理解异常含义的情况下 catch——让异常向上传播给能处理的代码

---

## 异常过滤器 vs catch 块的选型

> 异常过滤器（`when` 子句）在 catch 块之前求值，不匹配时栈帧不展开。

### 对比

| 特性 | `catch ... when (condition)` | `catch` + `if` + `throw` |
|------|-----|-----|
| 栈帧保留 | ✅ 未匹配时栈帧完整 | ❌ 栈帧已展开 |
| 性能 | ✅ 略优（不进入 catch 块） | ❌ 略差（进入 catch 再判断） |
| 可调试性 | ✅ 过滤条件可在调试器中查看 | ❌ 需要手动检查 |
| 代码清晰度 | ✅ 语义明确 | ❌ 需要嵌套 if |

```csharp
// ✅ 推荐：异常过滤器（栈帧完整保留）
try
{
    var data = await FetchDataAsync(url, ct);
}
catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
{
    _logger.LogWarning("Resource not found: {Url}", url);
    return null;
}
catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.TooManyRequests)
{
    _logger.LogWarning("Rate limited, retrying after delay");
    await Task.Delay(TimeSpan.FromSeconds(5), ct);
    return await FetchDataAsync(url, ct);
}

// ❌ 等价但更差的写法
try
{
    var data = await FetchDataAsync(url, ct);
}
catch (HttpRequestException ex)
{
    if (ex.StatusCode == HttpStatusCode.NotFound)
    {
        _logger.LogWarning("...");
        return null;
    }
    else if (ex.StatusCode == HttpStatusCode.TooManyRequests)
    {
        _logger.LogWarning("...");
        await Task.Delay(TimeSpan.FromSeconds(5), ct);
        return await FetchDataAsync(url, ct);
    }
    throw; // 不匹配的异常重新抛出
}
```

### 过滤器的注意事项

```csharp
// ⚠️ 过滤器中的副作用可能被执行两次！
// 场景：过滤器抛出异常时，CLR 会用其他线程重新求值过滤器
catch (Exception ex) when (LogAndCheck(ex)) // 如果 LogAndCheck 有副作用
{
    // ...
}

static bool LogAndCheck(Exception ex)
{
    _logger.LogError(ex, "Caught exception"); // 可能执行两次！
    return ex is InvalidOperationException;
}

// ✅ 过滤器保持纯函数
catch (InvalidOperationException ex) when (ex.Message.Contains("state"))
{
    // 纯条件判断，无副作用
}
```

---

## 异常消息规范

```csharp
// ✅ 包含技术细节（面向开发者，不面向最终用户）
throw new InvalidOperationException(
    $"Cannot transition order {orderId} from {currentStatus} to {targetStatus}. " +
    $"Valid transitions from {currentStatus}: [{string.Join(", ", validTransitions)}]");

// ❌ 含糊不清的异常消息
throw new InvalidOperationException("Something went wrong");
throw new ArgumentException("Invalid parameter");
throw new Exception("Error"); // 永远不要直接抛 System.Exception
```

### 异常消息应包含

| 要素 | 示例 |
|------|------|
| 什么操作失败 | "Cannot transfer funds" |
| 关键参数值 | "OrderId=abc-123, Amount=500" |
| 当前状态 | "Current status: Pending" |
| 期望条件 | "Expected status: Approved or Shipped" |
| 排查线索 | "Check if the order has been cancelled" |

---

## 禁止事项

- **MN21** 禁止 `throw new Exception("...")`（太宽泛，无法精确处理）
- **MN22** 禁止 `throw ex;`（丢失原始栈帧，必须用 `throw;`）
- **MN23** 禁止空 catch `catch { }` 或 `catch (Exception) { }`（吞掉异常）
- **MN24** 禁止在 `catch` 块中做 I/O 或耗时操作
- **MN25** 禁止在 `finally` 块中抛出异常
- **MN26** 禁止用异常控制正常业务流程（用 TryParse、返回值等替代）
- **MN27** 禁止在构造函数中抛出异常后不做资源清理（构造函数中的异常必须保证无泄漏）
- **MN28** 禁止从自定义异常类中省略序列化构造器（跨边界时会导致 `SerializationException`）
