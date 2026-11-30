---
name: code-explore
description: 对未知或半熟悉的代码库做循序探索，产出结构化知识库与备忘。仅当用户明确
  表达探索意图（探索/阅读分析/摸清/调研/重新扫一遍/做个备忘）并给出目录路径或明确
  指向当前工作目录时使用。以下情况不要使用：询问某个函数或配置在哪、询问报错怎么修、
  要求改代码或重构、只提到项目名而无探索意图、已有 .explore/ 且用户只是提问
  （应提示使用 code-explore-ask）。
argument-hint: "<目录路径> [--mode init|update] [--strategy P|F|L|Y] [--depth quick|standard|deep] [--goal <目的>] [--scope <相对路径>]"
disable-model-invocation: true
---

# 代码探索

## 触发判定

必须**同时**满足两条：

1. 用户明确表达探索意图：探索 / 阅读分析 / 摸清 / 调研 / 梳理 / 重新扫一遍 / 做个备忘
2. 给出目录路径，或明确指向当前工作目录

**不触发**：

| 用户说的 | 正确处理 |
|---|---|
| 「X 函数在哪」「这个报错怎么修」 | 直接检索回答，不启动本 skill |
| 「这个库的鉴权是怎么实现的」且存在 `.explore/KB/` | 提示使用 `code-explore-ask` |
| 「帮我加个接口」「重构这块」 | 走编码 skill |
| 只提项目名，无探索意图 | 反问一句，不启动 |

## 旧版迁移

启动前检查 `<dir>/.recon/`：

- 存在 `.recon/` 且不存在 `.explore/` → 提示「检测到旧版知识库 `.recon/`，是否重命名为 `.explore/`（只改名，不重算）」
- 用户确认 → `os.rename`，并在 `state.json` 写 `migrated_from: ".recon"`
- 用户拒绝 → 中止，不探索（避免两套目录并存）
- 两者都存在 → 报错，要求用户先人工处理

## 模式判定

| 条件 | mode |
|---|---|
| `.explore/state.json` 不存在 | `init` |
| 存在，用户说「更新 / 重新看看 / 代码变了」 | `update` |
| 存在，用户说「重新探索 / 从头来」 | `init`，先备份为 `.explore.bak.<时间戳>` |

## 执行流程

```text
0.  references/00-intake.md          校验入参、定 mode、处理迁移、路径安全闸
1.  references/01-precheck.md        规模画像 + 检索能力 A/B/C + 目录分类
2.  references/02-tiering.md         档位 T0–T4 + 升级因子 + 预算定额
    references/03-strategy.md        策略 P/F/L/Y + 策略系数
    references/04-depth-and-stages.md  depth + 阶段集 + S0~S4 内部比例
3.  GATE 1（references/08-gates.md）  画像卡 + 策略卡 + 将启用的早停规则
4.  Y 策略先走 references/pyramid-L0-L2.md
    L0 → Gate → L1 → Gate → L2 → Gate → 重判档位 → 回第 5 步
5.  references/13-search-pack.md      一次扫描产出 P1–P7（含目录标签、同构分组）
6.  按阶段集循环：
      a. 加载 stages/stage-n + 05-evidence + 06-writing-rules + 18-early-stop
      b. 按 17-budget 领本阶段额度，执行，触发早停即停
      c. 按 07-handoff 落 session（含预算结算与早停记账）
      d. T2 起 S2/S3/S4 按 14-parallel 并行（先分配预算后执行）
      e. 按 09-kb 写卡（claim 级）→ 跑 kb_reindex.py
7.  S0–S4 完成 → GATE 2（references/08-gates.md）
      出 milestones/memo-initial.md + 下一步建议表（六列含评分）
      等用户选靶
8.  S5 循环（可重复）：
      领单轮定额 → stage-5-module-deep → milestones/module-<name>.md
      → 更新卡 → reindex → 刷新建议表 → 回 GATE 2
9.  S6 → S7 → S8（depth=deep 时；S8 兼做 KB 比例与覆盖率抽查）
10. references/11-report-shape.md    出 milestones/report-final.md
11. 更新 state.json（含 budget 结算、heat 快照）
```

## 阶段细则索引

| 阶段 | 主题 | 细则 |
|---|---|---|
| S0 | 锚点阅读 | `stages/stage-0.md` |
| S1 | 主链路追踪 | `stages/stage-1.md` |
| S2 | 契约提取 | `stages/stage-2.md` |
| S3 | 模块与依赖 | `stages/stage-3.md` |
| S4 | 风险扫描 | `stages/stage-4.md` |
| S5 | 定向深化 | `stages/stage-5.md` |
| S6 | 决策卡（deep） | `stages/stage-6.md` |
| S7 | 技术债与建议（deep） | `stages/stage-7.md` |
| S8 | 报告生成 | `stages/stage-8.md` |

总述见 `04-depth-and-stages.md`；各阶段的预算比例见 `04` 第四节。

## 策略总表

| 策略 | 适用 | 纵轴 | 阶段关系 |
|---|---|---|---|
| **P** 路径 | T0/T1，单入口，链路短 | 主链路 | S1 主导；S3 退化为站点标注 |
| **F** 功能-模块集 | T2/T3，按业务功能组织 | 业务功能 | S3 主导；S1 每功能 1 条链路 |
| **L** 分层-模块集 | T2/T3，分层明显 | 技术层 | S3 主导；S1 1 条纵向穿透 |
| **Y** 金字塔 | T4 | 组织→层→模块集 | L0–L2 只做范围收缩，L3 后走完整流程 |

## 预算速查

完整规则见 `references/17-budget.md`，此处只列三条不可违背的：

| 规则 | 内容 |
|---|---|
| **两块定额独立** | S0~S4 一次授予；S5 逐轮授予，每轮独立结算，不跨轮累积 |
| **无预留** | 不设预留池。S0~S4 结余可转 S5 轮次，上限 +3 轮，余数作废 |
| **余量分级** | 已用 >80% 收紧精度，>95% 只读必读项，其余转 open_questions |

定额（standard / F / 无 goal 基准）：

| 档位 | S0~S4 定额 | S5 单轮定额 | 单模块最大轮次 |
|---|---|---|---|
| T0 | 全读 | 全读 | 1 |
| T1 | 15,000 | 3,000 | 1 |
| T2 | 35,000 | 6,000 | 2 |
| T3 | 60,000 | 10,000 | 2 |
| T4 | 100,000（须带 scope） | 12,000 | 2 |

## 知识库铁律

1. **claim 是唯一事实来源**，写在卡片 frontmatter 的 `claims[]`
2. 正文 `## C{n}` 节是叙述展开，与 frontmatter 不一致时以 frontmatter 为准
3. 正文有节而 frontmatter 无 claim → reindex 报 **ERROR**，必须补登记
4. 派生文件（`claims.jsonl` / `index.yaml` / `filemap.yaml`）**永不手工编辑**，随时可重建
5. 每阶段结束必须落卡 + reindex，不得攒批
6. 前序结论被推翻 → 该 claim 标 `diverged`，不静默覆盖
7. KB 密度（KB 行数 / 有效代码行）超出档位上限 1.5 倍 → 停止建新卡，只更新已有
8. 热度（hot/warm/cold）只在 `index.yaml` 派生，**不进卡 frontmatter**

## 硬约束

- **只读**：不修改被探索目录内任何文件（`.explore/` 除外）
- **命名不是证据**：目录名/文件名/类名不构成事实，必须看代码
- **目录不是依赖**：依赖以 import/using/#include 边表为准
- **测试不是规范**：测试说明"当前行为"，不说明"应该如此"
- **单点不推全局**：一个实现不推断整体架构
- **无 goal 不给改进建议**：S7 只出技术债
- **超预算立即停**，报告首行标「预算耗尽，覆盖 X%」
- **分片冲突并列呈现**，主 Agent 不仲裁
- **KB 未覆盖时禁止凭框架常识作答**：必须现场读，或明说读不到

## 与其他 skill 的关系

| skill | 分工 |
|---|---|
| `code-explore-ask` | 基于 KB 的问答与源码事实校验，共用 `09-kb` / `15-verify` / `16-query` 的规范 |
| `{{language_skill}}` | 管语言惯用法与编码规范。**事实以代码为准，解读以语言 skill 为准** |

## 失败处理

| 情况 | 动作 |
|---|---|
| 目录不存在 / 不可读 / 为空 | 明确告知，中止 |
| 多仓库（顶层多个 `.git`） | 停下让用户选一个，或只做仓库清单（见 `pyramid-L0-L2`） |
| 检索能力 C（无 rg/grep/find） | 按 `12-search-playbook` 的 C 类降级执行，报告首行强制标注可信度 |
| 预算耗尽 | 停止，出部分结果，report 首行标注 |
| 阶段连续失败 2 次 | 跳过该阶段，在 memo 的「未覆盖」节说明 |