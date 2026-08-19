---
AIGC:
    Label: "1"
    ContentProducer: 001191110102MACQD9K64018705
    ProduceID: 3436413628463923_0-drive/215195946466767292/dotnet-csharp-skill-memo.md
    ReservedCode1: ""
    ContentPropagator: 001191110102MACQD9K64028705
    PropagateID: 3436413628463923#1787065705931
    ReservedCode2: ""
---
# C# / .NET 技能拆分逻辑备忘

> 日期：2026-08-18
> 状态：规划中

## 核心原则

**csharp-base** 和 **dotnet-base** 是两个独立、并列的技能，不是主从关系。

- **csharp-base = 语言层**：管"代码怎么写对"
- **dotnet-base = 平台层**：管"应用怎么搭好"

判断标准：如果一条规则换个框架（比如从 ASP.NET Core 换成 MAUI）仍然成立，它属于 csharp-base；如果它依赖特定框架或运行时基础设施，它属于 dotnet-base。

## 技能边界划分

```
csharp-base（语言规范）              dotnet-base（平台框架）
├── 命名                            ├── ASP.NET Core（Minimal APIs、中间件、路由）
├── 类设计 / SOLID                  ├── 架构模式（Clean Arch、CQRS、MediatR）
├── 成员设计                        ├── 数据访问（EF Core、Dapper、Repository）
├── 现代 C# 9-14                    ├── 认证授权（JWT、Identity、Policy）
├── async/await 模式                ├── 云原生（Docker、K8s、健康检查、Redis）
├── 资源管理（IDisposable）         ├── DI 配置模式
├── 安全编码（注入/密码/密钥）      ├── 配置管理（Options Pattern）
├── 性能（Span/LINQ/集合选型）      ├── 日志（Serilog/结构化日志）
├── Nullable / 代码分析器           ├── 可观测性（OpenTelemetry）
└── 可维护性 / 可测试性             └── （待补充：Generic Host、HTTP Client、缓存、序列化）
```

## 交叉地带的归属判断

| 主题 | 归属 | 理由 |
|------|------|------|
| async/await 语法 | csharp-base | 语言特性，与框架无关 |
| DI 容器配置（AddScoped/AddTransient） | dotnet-base | 依赖 MS.Ext.DI 框架 |
| DI 原则（依赖倒置、构造注入） | csharp-base | SOLID 的一部分，语言设计层面 |
| IDisposable / using | csharp-base | 语言级语法和 CLR 机制 |
| EF Core 查询模式 | dotnet-base | 框架特定 API |
| Span<T> / Memory<T> | csharp-base | 语言+CLR 级性能特性 |
| ILogger 接口使用 | dotnet-base | MS.Ext.Logging 框架 |
| 异常设计（自定义异常类） | csharp-base | 语言层类型设计 |
| 异常处理策略（全局异常中间件） | dotnet-base | 框架层行为 |
| 泛型约束 / 泛型算法 | csharp-base | 语言特性 |
| JsonSerializer 配置 | dotnet-base | System.Text.Json 框架 |
| 记录类型 / 模式匹配 | csharp-base | 纯语言特性 |

## 独立使用场景

### csharp-base 独立使用
- **代码审查**：只看代码质量，不关心运行在什么框架上
- **新人培训**：C# 语言规范入门
- **跨框架项目**：MAUI、Unity、Blazor 等非 ASP.NET 项目

### dotnet-base 独立使用
- **项目脚手架**：搭建新的 ASP.NET Core 项目
- **架构评审**：评估分层、DI、中间件配置
- **运维部署**：Docker、K8s、健康检查、可观测性

### 两个同时使用
- **完整的 ASP.NET Core 项目审查**：语言质量 + 框架用法
- **从零搭建全栈应用**：语言规范 + 框架脚手架

## 资料来源

| 资料 | 主要贡献给 |
|------|-----------|
| Dennis Doomen csharp-guidelines | csharp-base（骨架） |
| CLR via C#（34章） | csharp-base（深度原理增强） |
| Professional C# 12（19章） | 两者兼顾（csharp 部分 + .NET 平台部分） |
| dotnet-core-expert skill | dotnet-base（骨架） |
| MS Docs C# 文档门户 | csharp-base（C# 13/14 新特性） |
| MS Docs .NET 基础门户 | dotnet-base（DI、配置、日志、Host） |

---

> 本内容由 Coze AI 生成，请遵循相关法律法规及《人工智能生成合成内容标识办法》使用与传播。
