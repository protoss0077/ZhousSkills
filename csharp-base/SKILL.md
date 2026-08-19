---
name: csharp-base
description: C# 语言层编码规范。覆盖命名、类设计、现代C# 9-14、async/await、资源管理、性能、安全、异常设计、Nullable/代码分析器等，用于代码审查与开发规范。
version: "1.0.0"
domain: backend
triggers: C#, C# 10, C# 11, C# 12, C# 13, C# 14, .NET 6, .NET 7, .NET 8, .NET 9, 编码规范, 代码审查, 命名规范, 类设计, SOLID, async, await, IDisposable, Span, LINQ, Nullable, 异常设计
role: csharp-developer
scope: language
output-format: code + rules
---

# C# Base - 现代 C# 编码规范

## 技能定位

现代 C#（.NET 6+ / C# 10+）编码规范与审查标准。覆盖命名、设计、性能、安全、异步、资源管理等 17 个维度。
与 `csharp-base-code-reviewer` 审查技能配套使用：本技能定义"怎么写"，审查技能定义"怎么查"。

**适用范围：**
- .NET 6+ / C# 10+ 项目
- ASP.NET Core Web API / MVC
- 控制台应用、类库、微服务
- Blazor / MAUI（部分适用）

**不适用：**
- .NET Framework 4.x 及以下（部分规则可参考但不强制）
- Unity / Godot 等游戏引擎 C#（有自己的惯例）
- Xamarin Forms 旧项目

---

## 核心工作流

### 1. 编码规范查询流程

用户问"C# 中 XX 怎么写"或"XX 的规范是什么"时：

```
1. 识别场景关键词 → 查 Scene Routing 表
2. 定位到具体 reference 文件 → 读取对应章节
3. 给出规则 + 代码示例（Positive + Negative）
4. 如有跨文件关联（如"异步方法中的异常处理"→ async-concurrency.md + 异常章节），同时引用
```

### 2. 代码审查流程

对 C# 代码做规范审查时：

```
1. 通读代码，识别涉及的规范维度
2. 逐维度查 Reference Guide，对照 MUST DO / MUST NOT DO 检查
3. 问题按三级分类：
   - 🔴 漏洞 / 严重 BUG（安全风险、数据损坏、崩溃）
   - 🟡 强建议（性能、可维护性、可测试性明显缺陷）
   - 🔵 建议（风格、命名、可读性优化）
4. 每个问题给出：定位 → 规则引用 → 修复代码
```

### 3. 新文件 / 项目创建流程

创建新 C# 文件或项目结构时：

```
1. 查 layout.md → 文件模板和成员排序
2. 查 naming.md → 命名规范
3. 查 class-design.md → 类设计原则
4. 查 modern-csharp.md → 是否可用新语法糖
5. 查 resource-management.md → 是否涉及资源释放
6. 查 async-concurrency.md → 是否涉及异步
7. 查 security.md → 是否涉及安全敏感操作
```

---

## Reference Guide

| 文件 | 覆盖场景 |
|------|----------|
| `general.md` | 编码原则、类型系统、Nullable 引用类型、代码分析器 |
| `naming.md` | 命名规范（类/方法/变量/参数/接口/泛型） |
| `class-design.md` | 类设计、SOLID、继承、组合、值类型 vs 引用类型 |
| `member-design.md` | 方法/属性/构造函数/事件设计 |
| `maintainability.md` | 方法长度、圈复杂度、魔法数字、代码异味 |
| `testability.md` | 可测试性设计、依赖注入、Mock 友好 |
| `performance.md` | 性能优化、集合选型、LINQ、内存分配、Span<T> |
| `framework.md` | .NET 框架规则、DI、配置、日志、中间件 |
| `documentation.md` | XML 文档注释、README、API 文档 |
| `layout.md` | 文件布局、成员排序、using 指令、格式化 |
| `misc-design.md` | 枚举、运算符重载、扩展方法、**委托链/协变逆变**、**事件设计规范** |
| `exceptions.md` | **异常设计**：自定义异常模板、处理策略（全局/局部）、异常过滤器、重新抛出/包装、消息规范 |
| `modern-csharp.md` | **C# 9-14 新特性**：record、pattern matching、file-scoped namespace、global using、raw string、列表模式等 |
| `async-concurrency.md` | **异步编程**：async/await、Task、ValueTask、Cancellation、并发集合、线程安全 |
| `resource-management.md` | **资源管理**：IDisposable、using 声明、析构函数、非托管资源、释放模式 |
| `security.md` | **安全编码**：输入验证、注入防护、密钥管理、序列化安全、加密实践 |

---

## Scene Routing

| 场景 | 入口文件 | 补充参考 |
|------|----------|----------|
| 问"这个变量/方法怎么命名" | `naming.md` | `layout.md` |
| 问"这个类该怎么设计" | `class-design.md` | `member-design.md`, `testability.md` |
| 问"方法太长/太复杂" | `maintainability.md` | `performance.md` |
| 问"怎么写单元测试" | `testability.md` | `framework.md`（DI 部分） |
| 问"这段代码性能怎么优化" | `performance.md` | `modern-csharp.md`（Span<T>） |
| 问"DI/配置/日志怎么写" | `framework.md` | `testability.md` |
| 问"文件布局/格式化" | `layout.md` | `naming.md` |
| 问"枚举/运算符/委托/事件" | `misc-design.md` | `naming.md`, `exceptions.md` |
| 问"异常怎么设计/处理/自定义" | `exceptions.md` | `async-concurrency.md`（异步异常）, `general.md`（异常过滤器） |
| 问"能不能用 record / pattern matching / file-scoped namespace" | `modern-csharp.md` | `class-design.md` |
| 问"async/await 怎么写" | `async-concurrency.md` | `resource-management.md`（异步释放） |
| 问"IDisposable / using 怎么用" | `resource-management.md` | `async-concurrency.md`（IAsyncDisposable） |
| 问"怎么防止注入/SQL注入/XSS" | `security.md` | `framework.md`（中间件） |
| 问"Nullable 引用类型怎么开" | `general.md`（Nullable 章节） | `modern-csharp.md` |
| 做代码审查 | 全部文件 | 按三级分类输出 |

---

## MUST DO

### 通用原则
- **MD1** 所有新项目必须启用 `<Nullable>enable</Nullable>` 和 `<ImplicitUsings>enable</ImplicitUsings>`
- **MD2** 所有公开 API 必须有 XML 文档注释（`///`），至少包含 `<summary>`
- **MD3** 方法参数超过 3 个时，必须封装为参数对象（class 或 record）
- **MD4** 所有异步方法必须接受 `CancellationToken` 参数（公开 API 必须，私有方法推荐）
- **MD5** 所有 `IDisposable` 实现必须使用 `using` 声明或 `await using`（异步场景）
- **MD6** 所有外部输入（HTTP 参数、配置文件、用户输入）必须做验证，禁止信任外部数据
- **MD7** 所有异常必须用 try-catch 在最具体的层级捕获，禁止空 catch（`catch { }`）

### 命名
- **MD8** 类名、方法名、属性名用 PascalCase
- **MD9** 私有字段用 `_camelCase`（下划线前缀），局部变量和参数用 camelCase
- **MD10** 接口名以 `I` 开头，如 `IRepository`
- **MD11** 布尔变量/属性以 `Is`/`Has`/`Can`/`Should` 开头
- **MD12** 异步方法以 `Async` 结尾

### 类与成员设计
- **MD13** 类必须遵循单一职责，一个类只有一个变化的原因
- **MD14** 优先使用组合而非继承
- **MD15** 公开 API 优先使用 `record` 或 `init-only` 属性，保证不可变性
- **MD16** 构造函数不超过 3 个参数，超过则用参数对象或通过 DI 注入
- **MD17** 属性必须用自动属性（`{ get; set; }`），除非需要自定义逻辑
- **MD18** 方法长度不超过 40 行（不含空行和注释），超过则提取子方法

### 异步与资源
- **MD19** 异步方法必须用 `async/await`，禁止 `.Result` 或 `.Wait()` 阻塞
- **MD20** 高吞吐场景的底层 API 返回 `ValueTask<T>` 而非 `Task<T>`
- **MD21** 非托管资源必须实现完整 dispose pattern（含 finalizer）
- **MD22** `CancellationToken` 必须传递给所有下游异步调用

### 安全
- **MD23** 数据库查询必须用参数化查询或 ORM，禁止字符串拼接 SQL
- **MD24** 密码必须用 `BCrypt` / `Argon2` 等专用哈希算法，禁止 MD5/SHA
- **MD25** 密钥/连接字符串禁止硬编码，必须用 User Secrets / Azure Key Vault / 环境变量

### 性能
- **MD26** 高频热路径用 `Span<T>` / `Memory<T>` 避免分配
- **MD27** 集合预知大小时必须传 capacity（`new List<T>(capacity)`）
- **MD28** 字符串拼接超过 5 次必须用 `StringBuilder`

---

## MUST NOT DO

### 通用禁令
- **MN1** 禁止 `catch (Exception) { }` 或 `catch { }`（空 catch 吞掉异常）
- **MN2** 禁止在生产代码中使用 `Console.WriteLine` 做日志，必须用 `ILogger<T>`
- **MN3** 禁止硬编码连接字符串、API Key、密码，必须用配置系统
- **MN4** 禁止在循环中拼接字符串（用 `StringBuilder` 或 `string.Join`）
- **MN5** 禁止在异步路径中使用 `.Result`、`.Wait()`、`.GetAwaiter().GetResult()`（导致死锁）
- **MN6** 禁止 `async void` 方法（除事件处理器外）
- **MN7** 禁止在 `foreach` 循环中修改集合（会抛 `InvalidOperationException`）

### 设计禁令
- **MN8** 禁止公开可变集合属性（`public List<T> Items { get; set; }`），改用 `IReadOnlyList<T>` 或 `ReadOnlyCollection<T>`
- **MN9** 禁止用 `public` 字段（除 `[Serializable]` 兼容场景），必须用属性
- **MN10** 禁止超过 2 层的嵌套（用 early return / guard clause / 提取方法）
- **MN11** 禁止方法参数超过 3 个（封装为参数对象）
- **MN12** 禁止在构造函数中做耗时操作（数据库查询、HTTP 调用、文件 I/O）

### 类型与内存禁令
- **MN13** 禁止对值类型用 `== null` 比较（编译警告，无意义）
- **MN14** 禁止在高频路径上用 `DateTime.Now`（每次创建新实例），用 `DateTime.UtcNow`
- **MN15** 禁止在 LINQ 查询中用 `.Count() > 0`（全量遍历），改用 `.Any()`
- **MN16** 禁止对大集合用 `List<T>.Contains()`（O(n)），改用 `HashSet<T>`（O(1)）
- **MN17** 禁止在 `ToString()` 中抛异常或做耗时操作

### 安全禁令
- **MN18** 禁止在日志中输出密码、Token、连接字符串等敏感信息
- **MN19** 禁止用 `Random` 做安全相关随机数，必须用 `RandomNumberGenerator`
- **MN20** 禁止直接反序列化不可信数据（`JsonConvert.DeserializeObject`），必须配置类型白名单或使用安全序列化器
