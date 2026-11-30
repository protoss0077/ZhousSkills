# 06 写作规则

> **职责边界**：本文件只定义「话怎么写」——措辞、时态、句式、命名、禁用表达、
> 自检清单。**「证据够不够」不在本文件**，见 `05-evidence.md`。
> 本文件引用证据等级时只写 `E1`–`E5` 符号，不复述其定义。

## 目的

统一卡与文档的写法，保证 KB 可被检索、可被校验、可被他人接手。存储结构见 `09-kb.md`，本文件只讲**怎么写**。

## 一、术语表

全文统一，不混用同义词：

| 术语 | 定义 | 不用 |
|---|---|---|
| **探索** | 本 skill 的全流程 | 勘察、调研、分析（作名词时） |
| **卡** | KB 的最小存储单元，一个 `.md` 文件 | 条目、记录、文档 |
| **claim** | 一条可判定真假的事实陈述，写在卡 frontmatter | 事实、结论、要点 |
| **派生层** | 由卡自动生成的文件（claims.jsonl / index.yaml / filemap.yaml） | 索引、缓存 |
| **档位** | T0–T4 | 规模等级、级别 |
| **阶段** | S0–S8 | 步骤、环节 |
| **策略** | P / F / L / Y | 模式、方法 |
| **GATE** | 用户确认点（GATE 1 / GATE 2） | 检查点、卡点 |
| **早停** | E1–E13 的省预算规则 | 剪枝、跳过 |
| **后段池** | deep 时留给 S6–S8 的预算 | 预留 |

## 二、claim 写法

### 2.1 字段

```yaml
claims:
  - id: C1
    type: behavior | contract | constraint | structure | risk | decision | absence | unknown
    text: "一句话，可判定真假"
    confidence: confirmed | inferred | speculative
    evidence:
      - file: src/Api/OrderService.cs
        lines: "42-58"
        anchor: "public async Task<Order> Create("
        level: E1
    scope: "OrderService"        # 可选，限定适用范围
    tags: [order, validation]    # 可选，检索用
    since: "2026-11-15"          # 可选，首次记录日期
```

### 2.2 text 的硬要求

| 要求 | 正例 | 反例 |
|---|---|---|
| 一句话 | 「Create 在金额 ≤0 时抛 ArgumentException」 | 「Create 方法做了很多校验，比如金额、用户、库存……」 |
| 可判定真假 | 「订单创建后状态为 Pending」 | 「订单创建流程比较合理」 |
| 不含模糊词 | 「超时 30 秒」 | 「超时大约 30 秒左右」 |
| 不含推测词 | 「返回值为 null」（读到才写） | 「应该会抛异常」 |
| 主语明确 | 「OrderService.Create 校验金额」 | 「这里会校验」 |
| 不写主观评价 | 「使用 for 循环遍历」 | 「使用 for 循环，效率不高」 |

**「效率不高」「设计不合理」这类评价不属于 claim**，属于 S7 的改进建议，写在 report 里。

### 2.3 一条 claim 只说一件事

反例：

```yaml
text: "Create 校验金额 >0、用户存在、库存充足，并写入 DB"
```

正例（拆四条）：

```yaml
- id: C1
  text: "Create 在 amount <= 0 时抛 ArgumentException"
- id: C2
  text: "Create 在 userId 不存在时抛 NotFoundException"
- id: C3
  text: "Create 在库存不足时返回 null（不抛异常）"
- id: C4
  text: "Create 成功后写入 Orders 表并返回新订单 Id"
```

**为什么必须拆**：校验时其中一条变了，整条 claim 就失效，无法定位差异。拆开后只有变的那条标「已变化」。

### 2.4 confidence 的选择

| 情况 | confidence |
|---|---|
| 读到实现，明确如此 | `confirmed` |
| 只读到签名/类型，推断行为 | `inferred` |
| 由命名/注释/多处一致推测 | `speculative` |

**规则**：写不准就降级，不要为了"看起来完整"硬写 `confirmed`。`speculative` 的 claim 在 ask 时会带「未验证」标记，用户能自己判断。

## 三、正文 `## C{n}` 节

### 3.1 格式

```markdown
## C1 Create 的金额校验

`Create` 在 `amount <= 0` 时抛 `ArgumentException`，错误信息为 `"Amount must be positive"`。

证据：`src/Api/OrderService.cs:44-46`

关联：见 [C3](#c3-create-的库存判断) 的库存分支，两者顺序为「先校验金额，再查库存」。
```

| 要素 | 要求 |
|---|---|
| 标题 | `## C{n} ` + claim 的简短概括（≤20 字） |
| 正文 | 展开说明：上下文、为什么重要、与其他 claim 的关系 |
| 证据 | 一行，指向 `path:lines` |
| 关联 | 可选，指向同卡或其他卡的 claim |

### 3.2 与 frontmatter 的关系

| 规则 | 说明 |
|---|---|
| 一一对应 | 每个 `## C{n}` 必须有同 id 的 claim；反之 claim 也应有对应节 |
| frontmatter 为准 | 两者不一致时，以 frontmatter 为事实来源 |
| 正文可省略 | `type: structure` 的 claim 可只有 frontmatter，不写正文节（在 frontmatter 加 `narrative: false`） |
| 缺 claim 报错 | 正文有 `## C{n}` 但 frontmatter 无对应 claim → `kb_reindex.py` 报 **ERROR** |
| 缺正文只警告 | frontmatter 有 claim 但无正文节 → **WARN**（允许，如 structure 类） |

### 3.3 编号规则

- 同卡内 `C1, C2, C3...` 连续，**不复用**
- claim 被推翻时，**不删编号**，标 `status: diverged` 并保留
- 新增 claim 从当前最大编号 +1 开始
- 跨卡引用写 `[卡名#C2]`，不写裸 `C2`

## 四、卡的类型与粒度

| 类型 | 一卡对应 | 行数上限 | 典型 claim 数 |
|---|---|---|---|
| `module` | 一个模块/命名空间/目录 | 150 | 3–8 |
| `class` | 一个类（仅公开面） | 80 | 2–5 |
| `api` | 一个公开 API 或一组同族 API | 60 | 1–4 |
| `flow` | 一条完整链路 | 120 | 3–6 |
| `risk` | 一条风险 | 60 | 1–3 |
| `decision` | 一个设计决策 | 80 | 1–2 |
| `layer` | 一个技术层 | 60 | 2–4 |

**行数上限的作用**：超限说明粒度太粗，应拆分。拆分规则：

| 情况 | 拆法 |
|---|---|
| module 卡超 150 行 | 拆为父卡（职责概览）+ 子模块卡（各自细节） |
| class 卡超 80 行 | 只保留公开面，私有细节删或移入 module 卡 |
| flow 卡超 120 行 | 拆主链路 + 子链路，子链路单独成卡 |

## 五、命名规范

### 5.1 卡文件名

```
<type>-<slug>.md
```

| 部分 | 规则 | 示例 |
|---|---|---|
| `type` | 七类之一：module / class / api / flow / risk / decision / layer | `module` |
| `slug` | 源标识转 kebab-case，全小写，仅 `a-z0-9-` | `order-service` |
| 分隔 | type 与 slug 之间一个 `-` | `module-order-service.md` |

**slug 生成规则**：

| 源 | 转法 | 示例 |
|---|---|---|
| 类名 `OrderService` | 驼峰拆词 + 小写 | `order-service` |
| 命名空间 `Acme.Api.Orders` | 取末两段 | `api-orders` |
| 目录 `src/Web/Pages` | 取末两段 | `web-pages` |
| 接口 `IOrderService` | 去 `I` 前缀再转 | `order-service` |
| 泛型 `Repository<T>` | 去泛型参数 | `repository` |

**冲突处理**：同名 slug 已存在时，追加父级限定：

```
module-order-service.md          # Acme.Api.Orders.OrderService
module-core-order-service.md     # Acme.Core.Orders.OrderService
```

仍冲突则追加序号 `-2`，但要在卡内 `aliases` 写明完整路径。

### 5.2 链路卡命名

```
flow-<动词>-<宾语>.md
```

示例：`flow-create-order.md`、`flow-settle-payment.md`、`flow-sync-user.md`。

动词取主链路的核心动作，不取入口方法名（入口可能是 `Post`，但链路是 `create-order`）。

### 5.3 风险卡命名

```
risk-<模块>-<风险短语>.md
```

示例：`risk-auth-bypass.md`、`risk-order-amount-overflow.md`。

**禁止**：`risk-1.md`、`risk-issue.md` 这类无信息命名。

### 5.4 模块备忘命名

```
milestones/module-<slug>.md
```

与 module 卡同名 slug，便于对应。

## 六、写作风格

### 6.1 陈述句，不写"我们"

| 反例 | 正例 |
|---|---|
| 「我们可以看到 Create 会校验金额」 | 「Create 校验金额」 |
| 「这里应该是做了缓存」 | 「使用了内存缓存（`MemoryCache`，TTL 60s）」 |
| 「建议后续优化」 | 改进建议写入 report 的「改进」节，卡内不写 |

### 6.2 不写过程，只写结论

| 反例 | 正例 |
|---|---|
| 「我先看了 OrderService，然后追到 Repository，发现……」 | 「Create 经 OrderService → OrderRepository → Orders 表」 |

过程记录进 session（`07-handoff`），卡里只留结论。

### 6.3 数字与单位

| 项 | 规则 | 示例 |
|---|---|---|
| 行号 | 纯数字 | `:42` |
| 区间 | 半角连字符 | `:42-58` |
| 时间 | 带单位，不用"左右" | `30s`、`5min` |
| 数量 | 千分位逗号 | `15,000` |
| 百分比 | 保留一位小数 | `87.3%` |
| 大小 | KB/MB/GB | `1.2MB` |

### 6.4 代码引用

| 场景 | 写法 |
|---|---|
| 行内代码 | 反引号包裹：`` `Create` ``、`` `amount <= 0` `` |
| 多行片段 | 三反引号 + 语言标注，**不超过 10 行** |
| 长片段 | 不贴，只写 `path:lines` 让读者自己看 |

**超过 10 行的代码不贴进卡**，这是 KB 不是代码副本。

### 6.5 中英混排

| 规则 | 示例 |
|---|---|
| 中英文之间加空格 | `使用 MemoryCache 缓存` |
| 中文与数字之间加空格 | `共 42 个文件` |
| 专有名词保留原文 | `DTO`、`JWT`、`gRPC` |
| 不翻译代码标识符 | `CreateOrderDto` 不写成「创建订单数据传输对象」 |

## 七、memo 的写法

### 7.1 memo-initial 结构

```markdown
# <项目名> 探索备忘

## 一句话结论
<这个项目是什么，怎么跑，核心在哪>

## 技术栈
| 层 | 技术 | 证据 |

## 主链路
<flow 卡链接 + 一段话概述>

## 模块地图
<module 卡链接 + 依赖关系>

## 关键契约
<api 卡链接，只列最常用的 5–10 个>

## 风险
<risk 卡链接 + severity 排序>

## 未覆盖
<open_questions 列表，按价值排序>

## 下一步建议
<六列评分表>
```

### 7.2 一句话结论的写法

必须在 100 字内说清三件事：**是什么 / 怎么跑 / 核心在哪**。

正例：

> 一个 .NET 8 的订单中台，入口 `src/Api/Program.cs`，主链路为 HTTP → MediatR → OrderService → EF Core → SQL Server。核心逻辑集中在 `src/Core/Orders/`，风险集中在支付回调与库存扣减的并发处理。

反例：

> 这是一个比较复杂的项目，包含很多模块，需要进一步探索。

### 7.3 未覆盖节的写法

每条必须含**为什么没覆盖**与**怎么补**：

```markdown
## 未覆盖

| # | 项 | 原因 | 补法 |
|---|---|---|---|
| 1 | 支付网关实现 | 接口无本仓库实现，疑似外部注入 | 需问用户或看外部包 |
| 2 | 报表模块 | S4 预算耗尽 | 建议 S5 单独一轮 |
| 3 | 定时任务调度 | 使用 Quartz，配置在 DB | 需查 DB 或问运维 |
```

只写「未覆盖：支付」而不写原因，等于没写。

## 八、report-final 的写法

### 8.1 结构

```markdown
# <项目名> 探索报告

> 预算：已用 52,300 / 60,000（87.2%）｜覆盖：文件 11.3%，有效 38.6%｜能力 A

## 1. 结论摘要
## 2. 架构与主链路
## 3. 模块清单
## 4. 契约摘要
## 5. 风险清单
## 6. 知识库状态
## 7. 未覆盖与待查
## 8. 改进建议（仅 deep + 有 goal）
## 9. 预算执行
## 10. 附录：卡索引
```

### 8.2 首行预算栏

固定格式，便于机器解析：

```
> 预算：已用 <spent> / <quota>（<pct>%）｜覆盖：文件 <x>%，有效 <y>%｜能力 <A|B|C>
```

预算耗尽时改为：

```
> 预算耗尽：已用 <spent> / <quota>｜覆盖：文件 <x>%，有效 <y>%｜能力 <A|B|C>
```

### 8.3 改进建议的写法（仅 deep + 有 goal）

每条四要素：

| 要素 | 内容 |
|---|---|
| 现状 | 引用 claim 编号与证据位置 |
| 目标 | 改成什么样，与 goal 的关系 |
| 改动点 | 涉及文件与大致范围 |
| 风险与成本 | 可能破坏什么，估计工时 |

**无 goal 时不出这一节**，只出技术债清单（`risk` 卡的汇总）。

## 九、禁止事项

| 禁止 | 原因 |
|---|---|
| 在卡里写「我认为」「可能」「大概」 | 主观词破坏可判定性 |
| 贴超过 10 行代码 | KB 不是代码副本 |
| 用目录名推断依赖 | 目录不是依赖 |
| 把评价写成 claim | 评价属 S7，claim 只记事实 |
| 引用不带行号 | 无法校验 |
| 一个 claim 塞多个事实 | 无法定位差异 |
| 在 memo 里复制卡的全文 | memo 是指引，卡是内容 |
| 未覆盖项不写原因 | 用户无法判断严重程度 |
| 预算见底悄悄降级 | 用户以为结论仍可靠 |

## 十、自检清单

写完一张卡，逐条过：

| # | 检查 | 通过标准 |
|---|---|---|
| 1 | 每个 `## C{n}` 有对应 frontmatter claim | 无孤儿节 |
| 2 | 每个 claim 的 text 是单句、可判定 | 无「和」「并」「以及」连接的多事实 |
| 3 | 每个 claim 有 ≥1 条证据 | evidence 非空 |
| 4 | `confirmed` 的 claim 有 E1 证据 | 无 E3 撑 confirmed |
| 5 | 证据含 `lines` 与 `anchor` | 双锚齐全 |
| 6 | 行数未超类型上限 | module ≤150 等 |
| 7 | 无主观评价词 | 无「合理」「优秀」「不佳」 |
| 8 | 中英混排有空格 | — |
| 9 | 跨卡引用格式正确 | `[卡名#C2]` |
| 10 | `narrative: false` 的 claim 确实无正文节 | — |