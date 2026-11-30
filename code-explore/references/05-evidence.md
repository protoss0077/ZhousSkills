# 05 证据规则

> **职责边界**：本文件只定义「证据够不够」——等级划分（E1–E5）、置信度判定、
> 降级规则、引用要求。**「话怎么写」不在本文件**，见 `06-writing-rules.md`。
> 两份文件独立，不合并。

## 目的

定义「什么算证据」「证据多强」「怎么写引用」。这是 KB 可信度的根，也是 `code-explore-ask` 做源码事实校验时的比对基准。

## 一、证据三等级

| 等级 | 名称 | 定义 | 示例 |
|---|---|---|---|
| **E1** | 直接证据 | 读到实现代码本身 | `OrderService.cs:42-58` 里有 `if (amount <= 0) throw ...` |
| **E2** | 结构证据 | 读到签名、类型、配置、schema，未读实现 | `IOrderService.cs:12` 的 `Task<Order> Create(CreateOrderDto dto)` |
| **E3** | 弱证据 | 命名、注释、文档、测试、提交信息 | 类名 `PaymentValidator`；注释 `// 校验金额上限` |

**规则**：

- claim 的 `evidence.level` 必须是 E1/E2/E3 之一
- E3 支撑的 claim，`confidence` 不得为 `confirmed`
- 一条 claim 可以有多条证据，取**最高等级**作为该 claim 的等级

## 二、confidence 三档

| 值 | 含义 | 允许的证据等级 |
|---|---|---|
| `confirmed` | 代码里明确如此，可直接引用 | 必须有 ≥1 条 E1 |
| `inferred` | 由签名/结构/多处一致推断 | E1 或 E2 |
| `speculative` | 由命名/注释/惯例推测，未验证 | E2 或 E3 |

**禁止**：

- 用 E3 支撑 `confirmed`
- 用「多处命名一致」支撑 `confirmed`（命名一致仍是 E3）
- 用测试文件支撑 `confirmed`（测试说明"当前行为"，不是"设计意图"，最高 `inferred`）

## 三、引用格式

### 3.1 文件引用

```
`path/to/file.ext:LINE`
`path/to/file.ext:START-END`
```

要求：

| 项 | 规则 |
|---|---|
| 路径 | 相对 `dir`（或 `scope`），用 `/` 分隔，不用 `./` 前缀 |
| 行号 | 必须是**当前版本**的实际行号；行号漂移时以函数名为主锚 |
| 区间 | 单点用单行号；一段逻辑用 `START-END`，跨度不超过 40 行 |
| 函数级 | 优先 `path:LINE`（函数声明行），必要时加函数名：`` `path:42 (Create)` `` |

### 3.2 双锚（防行号漂移）

claim 的 evidence 必须同时存两个锚：

```yaml
evidence:
  - file: src/Api/OrderService.cs
    lines: "42-58"
    anchor: "public async Task<Order> Create("
    level: E1
```

| 字段 | 用途 |
|---|---|
| `lines` | 快速定位 |
| `anchor` | 行号漂移时重新定位（取该行去空白后的前 40 字符） |

`code-explore-ask` 做校验时，先按 `lines` 找，找不到则按 `anchor` 全文搜。**只有两者都失败**才判「证据失效」。

### 3.3 卡间引用

```
[module-core-parser#C2]
[flow-create-order#C1, C3]
```

`#` 后是 claim 序号，不带空格。

## 四、claim 类型与最低证据要求

| claim 类型 | 最低等级 | 说明 |
|---|---|---|
| `behavior`（做什么） | E1 | 必须读到执行路径 |
| `contract`（签名/入参/出参） | E2 | 签名本身就是契约 |
| `constraint`（限制/校验/上限） | E1 | 必须读到判断语句 |
| `structure`（模块划分/依赖） | E2 | import/using 边即可 |
| `risk`（风险点） | E1 | 必须读到具体代码，不能凭"这个模式通常有风险" |
| `decision`（为什么这么写） | E1 或 E3+注释 | 有注释/文档用 E3，否则只能 `speculative` |
| `absence`（不存在某物） | E2 | 见 4.3 |

## 五、不可作为证据的东西

| 项 | 为什么不行 | 正确做法 |
|---|---|---|
| 目录名 / 文件名 | 可能是历史遗留，改名成本高 | 读文件内容确认 |
| 类名 / 方法名 | 可能名不副实（`Utils.process()`） | 读实现 |
| 注释 | 可能与代码不同步 | 注释只作线索，必须验证 |
| README / 设计文档 | 可能过期 | 文档与代码冲突时以代码为准，并记冲突 |
| 测试文件 | 说明当前行为，不说明设计意图 | 可支撑 `inferred`，不支撑 `confirmed` |
| 框架惯例 | 「Spring 项目一般都这样」不是证据 | 必须看到本仓库的实际配置 |
| 提交信息 | 可能描述的是未合入的意图 | 只看代码 |
| 目录结构 | 目录不是依赖，`A/` 下有 `B` 不代表 A 依赖 B | 看 import/using |

**唯一例外**：`absence` 类 claim 可以用「检索无结果」作证据，但必须写清检索式（见 4.3）。

## 六、证据冲突处理

### 6.1 代码与文档冲突

```
以代码为准，同时记两条：
- claim: "实际行为是 X"（confirmed, E1）
- claim: "文档声称 Y，与实现不符"（confirmed, E3，指向文档位置）
```

在 memo 的「不一致」节列出，供用户判断是文档过期还是代码有 bug。

### 6.2 两处代码冲突

如接口声明 `Create(dto)` 返回 `Order`，但实现返回 `Order?`（可空）：

```
不选边，记两条 claim，各自标 evidence，并加一条：
- claim: "接口声明与实现的可空性不一致"（confirmed, E1，指向两处）
```

### 6.3 测试与实现冲突

测试断言 `X`，实现是 `Y`：

```
- claim: "实现行为是 Y"（confirmed, E1）
- claim: "测试期望 X，当前测试应失败（或已 skip）"（confirmed, E1，指向测试）
```

不推断「哪个对」。这是设计意图问题，属于 S6 的范围。

### 6.4 多分片结论冲突

并行探索时两个分片对同一事实给出不同结论：

```
并列呈现两条 claim，各标 cid 来源，主 Agent 不仲裁。
在 memo 标「分片冲突」，建议用户看代码确认。
```

## 七、断链与不确定

### 7.1 追不到实现

按 E7 止损后，写一条特殊 claim：

```yaml
- id: C7
  type: absence
  text: "IPaymentGateway 的实现不在本仓库内，疑似外部注入"
  confidence: inferred
  evidence:
    - file: src/Api/OrderService.cs
      lines: "88"
      anchor: "await _gateway.Charge("
      level: E1
    - kind: search
      pattern: "class\\s+\\w+\\s*:\\s*IPaymentGateway"
      scope: "**/*.cs"
      result: "0 matches"
      level: E2
```

**`absence` 类 claim 必须写检索式与结果**，否则不可信。

### 7.2 无法判定

确实读不到（文件缺失、加密、二进制）时：

```yaml
- id: C8
  type: unknown
  text: "无法确认 X 的取值来源"
  confidence: speculative
  evidence: []
  note: "文件 src/Config/secret.bin 为二进制，未解析"
```

`unknown` 类 claim **不进 claims.jsonl 的检索索引**（避免污染问答），只在卡的正文与 memo 的 `open_questions` 中出现。

## 八、证据强度与预算的关系

| 余量状态 | 证据要求变化 |
|---|---|
| <80% | 按上表严格执行 |
| 80%–95% | 允许 `structure` 类降到 E3（有 import 但没读内容时，标 `inferred`） |
| >95% | 只对 `risk` 与 `constraint` 保证 E1，其余降级并标 `speculative` |

**降级必须显式**：不能悄悄把 `confirmed` 写成 `inferred` 而不说明。卡的 `note` 里写「预算见底，未读实现」。

## 九、S8 抽查的比对口径

`stage-8-factcheck` 与 `code-explore-ask` 的源码校验共用这套口径：

| 判定 | 条件 |
|---|---|
| **已确认** | 按 `lines` 或 `anchor` 找到代码，内容与 claim 一致 |
| **已变化** | 找到代码，但内容与 claim 不符（行为/签名/约束变了） |
| **新发现** | 找到代码，且发现 claim 未覆盖的重要事实 |
| **无法判定** | `lines` 与 `anchor` 都找不到，或文件已删 |

「已变化」必须给出**差异摘要**（旧 claim 说什么，现在代码是什么），不能只标一个标签。

## 十、常见错误

| 错误 | 后果 |
|---|---|
| 用类名当 `confirmed` 证据 | KB 可信度虚高，ask 答错 |
| 引用行号不带 anchor | 代码一改，全部证据失效，只能重探 |
| `absence` 不写检索式 | 无法复核，等于猜测 |
| 测试支撑 `confirmed` | 把"当前行为"当"设计意图" |
| 证据冲突时静默选一个 | 用户看不到矛盾，后续决策基于错误前提 |
| 预算见底就悄悄降级 | 用户以为结论仍是 `confirmed` |
| `unknown` 类 claim 进检索索引 | 问答命中一堆"不知道"，噪声 |