# 07 落盘与续接

## 目的

保证三件事：**随时可中断**、**中断后可续**、**预算与早停有账可查**。
卡与派生层见 `09-kb.md`，本文件管 session、state 与预算记账。

## 一、落盘时机

| 时机 | 必落 | 可选 |
|---|---|---|
| 每阶段结束 | session + state 阶段进度 | — |
| 触发早停 | session 的 `early_stops` 条目 | — |
| GATE 1 / GATE 2 通过 | state 的 `gates` 记录 + 用户选择 | — |
| S5 每轮结束 | `milestones/module-<slug>.md` + state 的 `deepened` | — |
| 预算跨越 80% / 95% | state 的 `budget.warnings` | session 记一次 |
| 用户中断 | 立即落当前进度，不攒批 | — |
| 探索完成 | `milestones/report-final.md` + state 终态 | — |

**不攒批**：一个阶段做完就落，不要等"全做完再写"。中断时丢的顶多是一个阶段的中间产物，不是全部。
**各阶段的具体落盘物与目录结构，见对应 `stages/stage-N.md` 的「落盘」节**。
**本表只定义时机与必落项，不定义产物形态**。

## 二、session 文件

### 2.1 命名与位置

```
.explore/sessions/S<stage>-<seq>.md
```

示例：`S2-01.md`、`S2-02.md`、`S5-03.md`。同一阶段多份按 seq 递增，**不覆盖**。

### 2.2 结构

```markdown
---
stage: S2
seq: 1
started: "2026-11-15T10:12:00+08:00"
ended: "2026-11-15T10:31:00+08:00"
budget_granted: 19200
budget_spent: 17450
files_read: 23
claims_added: [api-order-create#C1, api-order-create#C2]
early_stops: []
status: done | partial | failed
---

## 做了什么

读 `src/Api/Controllers/OrderController.cs` 与 `src/Api/Contracts/*.cs`，
提取 Create / Cancel / Query 三组契约。

## 关键发现

- Create 的 `dto.Items` 允许为空数组，服务端不校验（→ risk 候选）
- Cancel 有幂等判断，靠 `Order.Status` 而非请求 Id

## 未解决

- `QueryOrders` 的分页参数在 Controller 与 Service 两处都有，取哪个为准未确认

## 预算明细

| 文件 | 行数 | 说明 |
|---|---|---|
| OrderController.cs | 420 | 全读 |
| Contracts/*.cs | 8 文件 310 行 | 全读 |
| OrderService.cs | 780 | 只读公开方法（约 240 行） |
```

**`budget_spent` 按实际读入行数计**，不是按文件总行数。只读部分就只记部分。

## 三、state.json

### 3.1 完整结构

```json
{
  "version": 2,
  "dir": "/abs/path",
  "scope": null,
  "mode": "init",
  "created": "2026-11-15T10:00:00+08:00",
  "updated": "2026-11-15T14:22:00+08:00",

  "goal": "评估能否接入现有支付网关",
  "capability": "A",

  "tier": "T3",
  "strategy": "F",
  "depth": "standard",
  "factors": { "depth": 1.0, "strategy": 1.0, "goal": 1.2 },

  "current": { "stage": "S5", "seq": 3, "status": "running" },

  "budget": {
    "pre_quota": 72000,
    "pre_spent": 61300,
    "pre_by_stage": { "S0": 3400, "S1": 14100, "S2": 19600, "S3": 4600, "S4": 19600 },
    "post_pool": 0,
    "post_spent": 0,
    "s5_rounds_total": 3,
    "s5_rounds_used": 2,
    "s5_carry_rounds": 1,
    "s5_quota_per_round": 10000,
    "s5_spent_by_round": [9800, 10200],
    "warnings": ["pre 达到 85%，已收紧精度"]
  },

  "early_stops": [
    { "rule": "E1", "stage": "S2", "saved": 8200, "note": "src/Web/Pages 41 同构页，只读 1 个代表" },
    { "rule": "E8", "stage": "S4", "saved": 4200, "note": "连续 8 文件无风险命中，提前收" }
  ],

  "deepened": ["src/Core/Orders", "src/Core/Payments"],
  "open_questions": [
    { "q": "支付网关实现是否在本仓库外", "stage": "S1", "value": 5 },
    { "q": "QueryOrders 分页参数以哪处为准", "stage": "S2", "value": 3 }
  ],

  "gates": [
    { "gate": 1, "at": "2026-11-15T10:05:00+08:00", "choice": "pass" },
    { "gate": 2, "at": "2026-11-15T12:40:00+08:00", "choice": "deepen:src/Core/Orders" }
  ],

  "kb": { "cards": 96, "lines": 4820, "effective_code_lines": 201000, "ratio": 0.024 },

  "heat_snapshot": { "hot": 18, "warm": 41, "cold": 37, "at": "2026-11-15T14:20:00+08:00" },

  "snapshot": {
    "git_head": "a1b2c3d",
    "files": 2140,
    "lines": 487000,
    "exts": { ".cs": 1420, ".ts": 380 }
  }
}
```

### 3.2 字段约束

| 字段 | 写入时机 | 不可回退 |
|---|---|---|
| `tier` / `strategy` / `depth` | GATE 1 通过后 | 是（改需新 GATE） |
| `budget.pre_quota` | GATE 1 通过后 | 是 |
| `budget.pre_spent` | 每阶段结束 | 是（只增） |
| `current` | 每阶段开始/结束 | 否 |
| `early_stops` | 触发时追加 | 是（只追加） |
| `deepened` | S5 每轮结束 | 是（只追加） |
| `open_questions` | 随时，可关闭（加 `resolved`） | 否 |
| `gates` | 每次 GATE | 是（只追加） |

**`pre_spent` 只增不减**：中途改 depth 不回退已花额度（见 `04-depth-and-stages` 第六节）。

## 四、预算结算

### 4.1 S0~S4 池

```
pre_quota = 定额 × depth系数 × 策略系数 × (有goal ? 1.2 : 1.0)
```

| 档位 | 基准定额 |
|---|---|
| T1 | 15,000 |
| T2 | 35,000 |
| T3 | 60,000 |
| T4 | 100,000 |

### 4.2 阶段额度是软上限

| 规则 | 内容 |
|---|---|
| 单阶段额度 | `pre_quota × 阶段比例`（比例见 04 第四节） |
| 软上限 | 允许超 **20%**，超出必须从后续阶段预支并记录 |
| 总池硬上限 | `pre_spent` 累计**不可超** `pre_quota` |
| 预支记录 | 写进 session 的 `budget_note`：「S2 超支 3,200，从 S4 预支」 |

**为什么软上限**：S2 遇到一个大契约文件，硬卡在 19,200 会读到一半断掉，产出的卡是残缺的。允许 20% 余量读完，比留下半张卡更值。

**预支顺序**：先借 S4，再借 S3，最后借 S1。不借 S0（锚点没读完后续全错）。

### 4.3 S5 逐轮授予

| 规则 | 内容 |
|---|---|
| 单轮定额 | 按档位：T1 3k / T2 6k / T3 10k / T4 12k |
| 授予方式 | 每轮开始前授予，**不累积** |
| 未用完 | 不结转到下一轮（本轮的余量作废） |
| 超支 | 立即停，标 `partial`，产出部分备忘 |
| 轮次上限 | 每模块最多 2 轮（T0 为 1 轮） |

### 4.4 S0~S4 结余折算 S5 轮次

S0~S4 全部完成后结算：

```python
surplus = pre_quota - pre_spent
extra_rounds = min(3, surplus // 10000)
extra_quota_per_round = min(tier_s5_quota, surplus // max(1, extra_rounds))
# 余数作废
```

示例：

| 档位 | pre_quota | pre_spent | 结余 | 折算轮次 | 额外单轮定额 |
|---|---|---|---|---|---|
| T3 | 72,000 | 61,300 | 10,700 | 1 | min(10,000, 10,700) = 10,000 |
| T3 | 72,000 | 41,000 | 31,000 | 3（封顶） | min(10,000, 10,333) = 10,000 |
| T1 | 18,000 | 14,500 | 3,500 | 0 | — |
| T4 | 120,000 | 51,000 | 69,000 | 3（封顶） | min(12,000, 23,000) = 12,000 |

**封顶 3 轮的理由**：结余再多也不该无限加轮，否则"省预算"变成"多探索"，与省预算的初衷相反。3 轮足够覆盖 2–3 个关键模块。

**折算只发生在 GATE 2**：S0~S4 未全部完成时不折算，避免边探边算导致账目混乱。

### 4.5 deep 的后段池

`depth=deep` 时先拆 80/20：

```
pre_quota = 总额 × 0.8
post_pool = 总额 × 0.2
```

后段池**只服务 S6/S7/S8**，不可挪给 S0~S4 或 S5。S0~S4 结余可转入后段池（反向不可）。

## 五、早停记账

### 5.1 记什么

```json
{ "rule": "E8", "stage": "S4", "saved": 4200, "note": "连续 8 文件无风险命中，提前收" }
```

| 字段 | 要求 |
|---|---|
| `rule` | E1–E13 |
| `stage` | 触发阶段 |
| `saved` | **估算**省下的行数（不是精确值，写约数即可） |
| `note` | 一句话说明触发场景 |

### 5.2 saved 怎么估

| 早停类型 | 估法 |
|---|---|
| E1 同构 | 同构文件数 × 单文件平均行数 − 已读行数 |
| E2 生成代码 | 生成文件总行数（全部没读） |
| E3 配置/数据 | 抽样后未读的文件总行数 |
| E5 辅助函数 | 跳过的函数体行数合计 |
| E8 空转 | 抽样窗口内文件行数合计 |
| E10 测试代替 | 实现文件行数 − 测试文件行数 |
| E11 余量收紧 | 因收紧而未读的行数 |

估算误差不影响结论，但**必须记**——report 里要拿它解释"为什么只花了 52k 却覆盖了 38%"。

### 5.3 report 中的呈现

```markdown
## 预算执行

| 项 | 值 |
|---|---|
| 定额 | 60,000 |
| 实际消耗 | 52,300（87.2%） |
| 早停节省 | 约 18,600 行 |
| 结余折算 | +1 轮 S5 |

### 早停明细

| 规则 | 阶段 | 节省 | 场景 |
|---|---|---|---|
| E1 | S2 | ~8,200 | src/Web/Pages 41 同构页 |
| E8 | S4 | ~4,200 | 连续 8 文件无风险命中 |
| E2 | S3 | ~6,200 | src/gen 全量跳过 |
```

## 六、中断与续接

### 6.1 用户中断

用户说「先停」「等会儿再弄」：

1. 立即落当前 session（`status: partial`）
2. 更新 `state.current`
3. 回一句：「已保存到 S2 第 1 段，读了 23 个文件，产出 2 张 api 卡。下次说『继续』即可接上。」

**不要**在中断时跑完整 reindex（浪费），但若本次已加卡，reindex 是必须的（保证 KB 一致）。

### 6.2 续接

用户说「继续」「接着来」：

1. 读 `state.current` → 得到 `stage` 与 `seq`
2. 读该阶段最近一份 session → 得到已做与未做
3. **不重跑已完成部分**，从 session 的「未解决」节开始
4. 若 `status: failed`，先问用户是重试还是跳过

### 6.3 跨会话的上下文恢复

新会话（用户隔天再来）需要的最少信息：

| 需要知道 | 来源 |
|---|---|
| 探到哪了 | `state.current` |
| 花了多少 | `state.budget.pre_spent` |
| 定了什么档位/策略 | `state.tier` / `strategy` / `depth` |
| 有哪些未决 | `state.open_questions` |
| KB 有多少 | `state.kb` |
| 上次结论在哪 | `milestones/` 目录列表 |

**恢复时不重读全部卡**，只读 `milestones/memo-initial.md`（若有）+ 当前阶段相关卡。

## 七、update 模式的增量

本文件只定接口，判定逻辑在 `10-resume-and-sync.md`。

### 7.1 三级判定

| 级别 | 触发 | 动作 |
|---|---|---|
| **L1 局部更新** | 变更文件 <5% 且不涉主链路 | 只重读变更文件，更新对应卡 |
| **L2 结构更新** | 变更 5%–30%，或涉主链路 | 重跑 S1/S3，S2/S4 增量 |
| **L3 重建** | 变更 >30%，或主语言/框架变了 | 建议重新 init（保留旧库为 `.explore.bak`） |

### 7.2 记录

`state.update_delta`：

```json
{
  "from_head": "a1b2c3d",
  "to_head": "d4e5f6a",
  "changed_files": 42,
  "changed_ratio": 0.0196,
  "level": "L1",
  "affected_cards": ["module-order-service", "api-order-create"]
}
```

## 八、常见错误

| 错误 | 后果 |
|---|---|
| 攒到最后一次性落盘 | 中断即全丢 |
| `budget_spent` 按文件总行数记 | 预算虚高，档位误判 |
| 阶段超支不记预支 | 总池超了才发现，账目对不上 |
| S5 余量结转下一轮 | 违反"逐轮独立结算"，轮次失控 |
| 边探边折算 S5 轮次 | 账目混乱，且鼓励少花 |
| 早停不记 saved | report 无法解释覆盖率与消耗的关系 |
| 续接时重跑已完成阶段 | 白烧预算，且可能产出冲突结论 |
| 中断时跑全量 reindex | 浪费，且中断本身就是缺预算 |
| `pre_spent` 因改 depth 回退 | 违反只增规则，预算失真 |