# General Guidelines (AV0100)

| Rule | Guideline |
|------|-----------|
| [AV0100](https://csharpcodingguidelines.com/general-guidelines/#AV0100) | Understand the logical and physical boundaries of your codebase; cross-boundary communication must go through well-defined contracts. |
| [AV0105](https://csharpcodingguidelines.com/general-guidelines/#AV0105) | Use design patterns to communicate intent (*Repository*, *Factory*, *Strategy*, etc.). |
| [AV0110](https://csharpcodingguidelines.com/general-guidelines/#AV0110) | Prefer composition over inheritance; reserve inheritance for true "is-a" relationships. |
| [AV0112](https://csharpcodingguidelines.com/general-guidelines/#AV0112) | Apply the Principle of Least Surprise: name things predictably, avoid hidden side effects, follow platform conventions. |
| [AV0115](https://csharpcodingguidelines.com/general-guidelines/#AV0115) | Keep It Simple (KISS): the simplest solution that fully solves the problem is almost always the best. |
| [AV0120](https://csharpcodingguidelines.com/general-guidelines/#AV0120) | You Ain't Gonna Need It (YAGNI): build what is needed now, not what might be needed someday. |
| [AV0125](https://csharpcodingguidelines.com/general-guidelines/#AV0125) | Don't Repeat Yourself (DRY) within a bounded context; allow limited duplication across boundaries to avoid coupling. |
| [AV0130](https://csharpcodingguidelines.com/general-guidelines/#AV0130) | Apply the four pillars of OOP (encapsulation, abstraction, inheritance, polymorphism) as tools, not goals. |
| [AV0135](https://csharpcodingguidelines.com/general-guidelines/#AV0135) | Treat AI-generated code as your own: review, understand, and verify every line before committing it. |


---

# Nullable 引用类型（C# 8+）

> 启用 Nullable 后，编译器在编译期检测 null 引用，消除大部分 NullReferenceException。

## 启用方式

```xml
<!-- .csproj -->
<PropertyGroup>
    <Nullable>enable</Nullable>
    <WarningsAsErrors>nullable</WarningsAsErrors>
</PropertyGroup>
```

## 核心规则

```csharp
// ✅ 可空引用类型：明确标注可能为 null 的参数和返回值
public string? FindName(int id) => ...;  // 可能返回 null
public void Process(string name) => ...; // 禁止传 null

// ✅ 用 ? 和 ?? 优雅处理可空
var name = user?.Name ?? "Unknown";
var count = list?.Count ?? 0;

// ✅ null 条件检查
if (user is not null)
{
    user.DoSomething(); // 编译器知道 user 不为 null
}

// ✅ 断言（谨慎使用）
string name = GetUser()!; // "我确定这不是 null"
```

```csharp
// ❌ 忽略 null 警告
string name = GetUser(); // 警告：可能为 null
string name = GetUser()!; // 滥用 ! 掩盖问题
```

## 常见场景

| 场景 | 类型标注 |
|------|----------|
| 数据库查询结果 | `T?`（可能不存在） |
| 构造函数必填参数 | `T`（不可为 null） |
| 可选方法参数 | `T?` + 默认值 |
| 集合属性 | `IReadOnlyList<T>`（集合本身不可为 null，但可空元素用 `T?`） |
| 事件 | `EventHandler<T>?`（订阅前为 null） |

## 规则
- 所有新项目必须启用 `<Nullable>enable</Nullable>`
- 不要随意用 `!`（null-forgiving operator）消除警告，应修正类型声明
- 公开 API 的参数和返回值必须正确标注可空性
- 旧项目渐进式迁移：先开 `#nullable enable` 逐文件，最后全局开启

---

# 代码分析器配置

> .NET 内置的 Roslyn 分析器能在编译期发现 Bug、性能问题和规范违规。

## 推荐配置

```xml
<!-- .csproj -->
<PropertyGroup>
    <AnalysisLevel>latest</AnalysisLevel>
    <AnalysisMode>All</AnalysisMode>
    <EnableNETAnalyzers>true</EnableNETAnalyzers>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <CodeAnalysisTreatWarningsAsErrors>true</CodeAnalysisTreatWarningsAsErrors>
</PropertyGroup>
```

```editorconfig
# .editorconfig（项目根目录）
root = true

[*.cs]
# 严重度配置
dotnet_diagnostic.CA1031.severity = warning   # 不捕获通用异常
dotnet_diagnostic.CA1303.severity = suggestion # 不要硬编码字符串（国际化）
dotnet_diagnostic.CA1822.severity = warning    # 标记为 static
dotnet_diagnostic.CA2007.severity = warning    # await 后 ConfigureAwait

# 命名规则
dotnet_naming_rule.private_fields_should_be_camel_case_with_underscore.severity = warning
dotnet_naming_rule.private_fields_should_be_camel_case_with_underscore.symbols = private_fields
dotnet_naming_rule.private_fields_should_be_camel_case_with_underscore.style = camel_case_with_underscore

dotnet_naming_symbols.private_fields.applicable_accessibilities = private
dotnet_naming_symbols.private_fields.applicable_kinds = field

dotnet_naming_style.camel_case_with_underscore.capitalization = camel_case
dotnet_naming_style.camel_case_with_underscore.required_prefix = _
```

## 推荐第三方分析器
- **SonarAnalyzer.CSharp**：600+ 规则，覆盖 Bug、安全漏洞、代码异味
- **Meziantou.Analyzer**：.NET 特化规则集
- **Microsoft.CodeAnalysis.NetAnalyzers**：微软官方（.NET SDK 内置）


---

# 类型系统深度原理

## 装箱/拆箱的性能成本

> CLR 值类型在需要引用类型语义时会自动装箱——这是隐藏的性能杀手。

### 装箱的三步操作
1. 在托管堆分配内存（值类型字段 + 类型对象指针 + 同步块索引）
2. 将值类型字段复制到堆内存
3. 返回对象引用

### 常见隐性装箱场景

```csharp
// ❌ 隐式装箱：值类型传给 Object 参数
int count = 42;
Console.WriteLine("Count: " + count); // count 被装箱！
// 等价于：String.Concat((object)count, ...)

// ✅ 使用重载避免装箱
Console.WriteLine("Count: {0}", count); // 内部调用 ToString()
Console.WriteLine($"Count: {count}");    // 字符串插值，编译器优化

// ❌ ArrayList 等非泛型集合导致装箱
var list = new ArrayList();
list.Add(42);  // 装箱
int val = (int)list[0]; // 拆箱 + 复制

// ✅ 使用泛型集合，完全避免装箱
var list = new List<int>();
list.Add(42);  // 无装箱
int val = list[0]; // 直接读取
```

### 避免装箱的策略

| 策略 | 示例 |
|------|------|
| 使用泛型集合 | `List<T>` 替代 `ArrayList` |
| 使用泛型接口 | `IComparable<T>` 替代 `IComparable` |
| 字符串插值 / 格式化重载 | `$"{intVal}"` 替代 `"val: " + intVal` |
| 避免将值类型存储为 `object` | 不用 `object` 字段存 `int`/`struct` |

### 规则
- 热路径上严禁出现隐式装箱（用 ILDasm 或 `box` IL 指令检查）
- 非泛型集合（`ArrayList`、`Hashtable`）已淘汰，必须用 `System.Collections.Generic` 版本
- 值类型实现 `IEquatable<T>` 避免 `Equals(object)` 的装箱

## 异常堆栈开销原理

> 抛出异常的成本远高于大多数开发者预期——CLR 需要遍历调用栈、构造 StackTrace、展开帧。

### 异常的实际开销

| 操作 | 成本 |
|------|------|
| `new Exception(...)` | **高**：捕获完整 StackTrace（遍历调用栈、获取符号信息） |
| `throw` | 遍历调用栈寻找匹配 catch 块 |
| `finally` 展开 | 执行所有中间 finally 块 |
| 正常路径 vs 异常路径 | 正常路径**零成本**；异常路径比正常路径慢 **1000x+** |

```csharp
// ❌ 用异常控制流程（每次进入 try 都有隐藏成本）
public int? ParseNumber(string s)
{
    try { return int.Parse(s); }
    catch (FormatException) { return null; } // 异常驱动控制流
}

// ✅ 用 TryParse 避免异常（正常路径零成本）
public int? ParseNumber(string s)
{
    return int.TryParse(s, out var result) ? result : null;
}

// ✅ C# 7+ 的 out var 简洁写法
if (int.TryParse(input, out int value))
{
    Process(value);
}
```

### 规则
- **异常仅用于真正的异常情况**，禁止用于正常控制流
- 性能敏感代码优先使用 Try-Parse 模式、返回值模式
- `catch` 和 `finally` 块中不执行耗时操作（异常路径本身已经很慢）

## 异常过滤器（filter clauses）vs catch 块

> C# 6+ 的 `when` 子句编译为 IL 异常过滤器，在 catch 块执行前求值——不会展开栈帧。

```csharp
// ✅ 异常过滤器：匹配失败时栈帧保持完整
try
{
    await DownloadAsync(url, ct);
}
catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
{
    // 仅在 404 时进入
    _logger.LogWarning("Resource not found: {Url}", url);
}
catch (HttpRequestException ex) when (ex.StatusCode >= HttpStatusCode.InternalServerError)
{
    _logger.LogError(ex, "Server error for {Url}", url);
    throw; // 重新抛出，保留原始栈帧
}

// ❌ 等价的 catch + rethrow 版本（丢失原始栈帧信息）
try
{
    await DownloadAsync(url, ct);
}
catch (HttpRequestException ex)
{
    if (ex.StatusCode == HttpStatusCode.NotFound)
    {
        _logger.LogWarning("...");
    }
    else
    {
        throw; // CLR 不重置起点，但 Windows 会重置
    }
}
```

### 过滤器 vs catch 块的选型

| 场景 | 推荐 |
|------|------|
| 按异常属性条件分支 | `when` 过滤器 |
| 需要执行恢复逻辑 | `catch` 块 |
| 需要记录日志后继续 | `catch` 块 |
| 多个条件匹配不同异常子类 | `when` 过滤器（避免嵌套 if） |
| 调试时需要完整栈帧 | `when` 过滤器（未匹配时栈帧不展开） |

### 规则
- 条件捕获优先用 `when` 过滤器（保留栈帧、语义更清晰）
- 过滤器表达式必须是纯计算（不修改状态、不抛异常）
- 过滤器中避免复杂逻辑（求值失败会静默忽略）
