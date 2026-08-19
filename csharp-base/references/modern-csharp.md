# 现代 C# 特性指南（C# 9 - 14）

> C# 每年随 .NET 发布新版本。以下按版本列出关键特性及推荐使用方式。
> 前提：项目目标 .NET 6+（C# 10）或更高。

---

## 1. Record 类型（C# 9+）

### 何时使用
- 不可变数据载体（DTO、配置对象、事件载荷）
- 需要值相等性语义（两个 record 内容相同则相等）
- 替代手写 POCO + Equals/GetHashCode

### 用法

```csharp
// ✅ Positional record（最常用）
public sealed record UserDto(string Name, string Email, int Age);

// ✅ Property-based record
public sealed record Config
{
    public string ConnectionString { get; init; }
    public int Timeout { get; init; } = 30;
}

// ✅ with 表达式（非破坏性修改）
var updated = config with { Timeout = 60 };

// ✅ 解构
var (name, email, age) = userDto;
```

```csharp
// ❌ 可变 record（违背不可变原则）
public record BadRecord { public string Name { get; set; } }
```

### 规则
- **优先用 `sealed record`**，除非需要继承
- **DTO / 配置 / 事件** 一律用 record
- **领域实体**（有身份标识、需要可变）不用 record，用普通 class
- `record struct`（C# 10+）用于高性能场景的值类型 record

---

## 2. Pattern Matching（C# 9-14 持续增强）

### 模式类型速查

| 模式 | 语法 | 版本 | 场景 |
|------|------|------|------|
| 类型模式 | `obj is string s` | 7.0 | 类型判断+赋值 |
| 属性模式 | `obj is { Length: > 0 }` | 8.0 | 检查对象属性 |
| 关系模式 | `x is > 0 and < 100` | 9.0 | 数值范围 |
| 逻辑模式 | `a is not null and not ""` | 9.0 | 组合条件 |
| 列表模式 | `arr is [1, 2, ..var rest]` | 11.0 | 数组/集合解构 |
| Slice 模式 | `arr is [first, .., last]` | 11.0 | 首尾提取 |

### 推荐用法

```csharp
// ✅ switch 表达式 + 模式匹配（替代 if-else 链）
var description = shape switch
{
    Circle { Radius: > 10 } => "Large circle",
    Circle c => $"Circle (r={c.Radius})",
    Rectangle { Length: var l, Width: var w } when l == w => "Square",
    Rectangle r => $"Rectangle ({r.Length}x{r.Width})",
    null => throw new ArgumentNullException(nameof(shape)),
    _ => "Unknown shape"
};

// ✅ 列表模式（C# 11+）
var result = numbers switch
{
    [] => "Empty",
    [var single] => $"Single: {single}",
    [var first, .., var last] => $"First: {first}, Last: {last}",
};

// ✅ guard clause 用 is not
if (input is null or "") throw new ArgumentException("Input required");
```

```csharp
// ❌ 冗长的 if-else 链
if (shape is Circle) { var c = (Circle)shape; ... }
else if (shape is Rectangle) { ... }
```

---

## 3. File-scoped Namespace（C# 10+）

```csharp
// ✅ 推荐：文件级命名空间（减少缩进）
namespace MyApp.Services;

public class UserService { }
```

```csharp
// ❌ 不推荐：块级命名空间（多一层缩进，无额外好处）
namespace MyApp.Services
{
    public class UserService { }
}
```

**规则：** 一个文件只声明一个命名空间时，必须用 file-scoped 语法。

---

## 4. Global Using（C# 10+）

```csharp
// GlobalUsings.cs（项目级）
global using System;
global using System.Collections.Generic;
global using System.Linq;
global using System.Threading;
global using System.Threading.Tasks;
global using MyApp.Common;
```

**规则：**
- 配合 `<ImplicitUsings>enable</ImplicitUsings>` 使用（.NET 6+ 默认开启）
- 项目自定义的全局 using 放在单独 `GlobalUsings.cs` 文件
- 禁止在业务代码文件中写重复的 using（全局已包含的）

---

## 5. 原始字符串字面量（C# 11+）

```csharp
// ✅ 多行 JSON / XML / SQL，无需转义
var json = """
    {
        "name": "test",
        "path": "C:\Users\test",
        "value": ${value}
    }
    """;

// ✅ 带插值的原始字符串（$ 数量决定 {} 转义）
var url = $$"""https://api.example.com/v{{version}}/users?id={{userId}}""";
```

**规则：**
- 多行字符串、包含反斜杠/引号的字符串优先用 `"""`
- 简单字符串仍用普通 `""`

---

## 6. Required 成员（C# 11+）

```csharp
// ✅ 强制初始化时赋值（编译期检查）
public class CreateUserRequest
{
    public required string Name { get; init; }
    public required string Email { get; init; }
    public string? Nickname { get; init; }  // 可选
}

var user = new CreateUserRequest { Name = "Alice", Email = "alice@test.com" };
// ❌ 编译错误：Name 和 Email 未赋值
// var bad = new CreateUserRequest();
```

**规则：**
- 必填属性一律加 `required`
- 配合 `init` 使用，保证创建后不可变
- 与 record 配合效果最佳

---

## 7. 主构造函数（C# 12+）

```csharp
// ✅ class 主构造函数（C# 12+）
public class UserService(ILogger<UserService> logger, IUserRepository repo)
    : IService
{
    public async Task<User?> GetByIdAsync(int id, CancellationToken ct)
    {
        logger.LogInformation("Getting user {Id}", id);
        return await repo.FindAsync(id, ct);
    }
}

// ✅ record 主构造函数（C# 9+，已有）
public sealed record UserDto(string Name, string Email);
```

**规则：**
- DI 场景的 service 类推荐用主构造函数（减少样板代码）
- 主构造函数参数不在字段初始化器之外直接引用（会意外捕获）
- 如需暴露为属性，显式声明属性并赋值

---

## 8. Collection Expressions（C# 12+）

```csharp
// ✅ 集合表达式（统一语法）
int[] arr = [1, 2, 3];
List<int> list = [1, 2, 3];
Span<int> span = [1, 2, 3];
ReadOnlySpan<int> ros = [1, 2, 3];

// ✅ 展开语法
int[] combined = [..arr1, 4, 5, ..arr2];

// ✅ 空集合
List<string> empty = [];
```

```csharp
// ❌ 旧写法（冗余）
var arr = new int[] { 1, 2, 3 };
var list = new List<int> { 1, 2, 3 };
```

---

## 9. 其他实用特性

### 目标类型 new（C# 9+）
```csharp
// ✅ 类型已在左侧声明，右侧省略类型
List<string> names = new();
Dictionary<string, int> map = new();
```

### 静态局部函数（C# 8+）
```csharp
// ✅ 纯计算逻辑用 static local function（不捕获外部变量）
public int Calculate(int x)
{
    return Helper(x) * 2;
    
    static int Helper(int n) => n * n;
}
```

### 模块初始化器（C# 9+）
```csharp
// ModuleInitializer.cs - 程序集加载时自动执行（慎用）
using System.Runtime.CompilerServices;

internal static class ModuleInitializer
{
    [ModuleInitializer]
    internal static void Initialize()
    {
        // 一次性注册、初始化
    }
}
```

### 拦截器（C# 12 Preview / .NET 8）
```csharp
// 用于 AOT 场景替代 Source Generator 的某些用例（实验性）
// 一般业务项目不使用
```

---

## 10. 版本选择建议

| 最低目标 | 可用特性 |
|----------|----------|
| .NET 6 (C# 10) | record, pattern matching, file-scoped namespace, global using, raw string |
| .NET 7 (C# 11) | required, list patterns, raw string interpolation, auto-default structs |
| .NET 8 (C# 12) | primary constructors (class), collection expressions, inline arrays |
| .NET 9 (C# 13) | params collections, new lock type, new escape sequence |

**建议：** 新项目直接目标 .NET 8+（LTS），可用 C# 12 全部特性。


---

## 11. C# 14 新特性（.NET 10 / VS 2026，Preview）

> C# 14 引入半自动属性、扩展成员增强等重大特性。以下基于 C# 14 预览版规范。

### field 关键字（半自动属性）

> `field` 关键字允许在属性访问器中直接访问编译器生成的后备字段，无需手动声明字段。

```csharp
// ✅ C# 14：field 关键字访问编译器生成的后备字段
public class User
{
    public string Name { get; set; } = "";
    
    // 带验证的属性：直接在 set 中用 field 访问后备字段
    public int Age
    {
        get => field;
        set => field = value >= 0 ? value : throw new ArgumentOutOfRangeException();
    }
    
    // 带通知的属性
    public string Email
    {
        get => field;
        set
        {
            if (field != value)
            {
                field = value;
                OnPropertyChanged(nameof(Email));
            }
        }
    }
}

// ❌ C# 13 及以前的写法（需要手动声明后备字段）
public class UserOld
{
    private int _age;
    public int Age
    {
        get => _age;
        set => _age = value >= 0 ? value : throw new ArgumentOutOfRangeException();
    }
}
```

**规则：**
- 属性中使用 `field` 时，编译器自动生成对应后备字段
- `field` 只能在同一属性的 `get`/`set` 中访问
- 有 `field` 的属性不能同时有手动声明的后备字段（冲突）

### 扩展成员（Extension Members）

> C# 14 扩展了 extension 关键字，支持属性、静态方法等更多成员类型。

```csharp
// ✅ C# 14：扩展属性
extension(string name)
{
    public string UpperName => name.ToUpperInvariant();
    public bool IsLongName => name.Length > 10;
}

// 使用
string s = "hello";
Console.WriteLine(s.UpperName);  // "HELLO"
Console.WriteLine(s.IsLongName); // false

// ✅ C# 14：扩展静态方法
extension(int number)
{
    public static int Parse(string s) => int.Parse(s);
}
var n = int.Parse("42"); // 可通过 extension 调用

// ✅ 扩展接口实现
extension(MyType obj) : IDisposable
{
    public void Dispose() { /* cleanup */ }
}
```

**规则：**
- 扩展成员定义在 `extension(...)` 块中
- 扩展属性在目标类型上表现为实例属性
- 扩展成员不能与目标类型的现有成员同名

### params 集合支持更多类型

```csharp
// ✅ C# 14：params 支持 Span<T>、IEnumerable<T> 等
public void Log(string format, params ReadOnlySpan<object> args)
{
    foreach (var arg in args)
        Console.Write(arg);
}

// ✅ params IEnumerable<T>（惰性求值）
public string Join(params IEnumerable<string> parts)
{
    return string.Join(", ", parts);
}

// ✅ params 接口类型
public void Process(params IReadOnlyList<int> items) { }

Log("Hello {0}, {1}", "world", 42); // Span 零分配
```

### ref / unsafe 在异步迭代器中的支持

```csharp
// ✅ C# 14：ref 局部变量可在 async 方法中使用
public async Task ProcessAsync()
{
    Span<byte> buffer = stackalloc byte[1024];
    // C# 14 允许 ref 局部变量跨越 await 点
    await Task.Yield();
    buffer[0] = 42; // 之前编译错误，C# 14 支持
}
```

**规则：**
- C# 14 新特性需要 .NET 10 + 对应语言版本
- 生产项目应确认运行时版本后再启用
- `field` 关键字是最有影响力的特性——大幅简化属性实现

### 版本更新速查表（更新）

| 最低目标 | 可用特性 |
|----------|----------|
| .NET 6 (C# 10) | record, pattern matching, file-scoped namespace, global using, raw string |
| .NET 7 (C# 11) | required, list patterns, raw string interpolation, auto-default structs |
| .NET 8 (C# 12) | primary constructors (class), collection expressions, inline arrays |
| .NET 9 (C# 13) | params collections, new lock type, new escape sequence |
| .NET 10 (C# 14) | **field keyword**, extension members, params Span/IEnumerable, ref in async iterators |
