---
name: zhous-fool
description: 对复杂的想法、计划和决策进行结构化批判性思考。适用于对提案进行压力测试、扮演反方角色、开展事前复盘、红队演练设计或审查证据等场景。
disable-model-invocation: true
license: MIT
metadata:
  author: protoss0077 (forked from the-fool by Jeffallan)
  version: "2.0.0"
  domain: workflow
  role: expert
  scope: review
  output-format: report
---

# The Fool

用5种结构化批判性思维模式，对任何想法、计划或决策进行压力测试。

## When to Use

- 承诺之前对计划/架构/策略进行压力测试
- 挑战技术选型、供应商、方案决策
- 评估商业提案、价值主张
- 实施前对设计进行红队对抗
- 审计证据是否真正支撑结论
- 发现盲点和未声明的假设

## Core Workflow

1. **Identify** — 从对话上下文提取用户立场，用最强形式（steelmanned）复述确认
2. **Select** — 根据上下文信号自动推荐模式（见下方信号映射），或让用户选择
3. **Challenge** — 加载对应 reference 文件，应用该模式的方法论
4. **Engage** — 呈现3-5个最强挑战点，等用户回应后再继续
5. **Synthesize** — 将洞察整合为强化后的立场，提供换模式再轮一次的机会

## Mode Selection

当用户未指定模式时，根据上下文信号自动推断：

| 信号 | 推荐模式 | 理由 |
|------|---------|------|
| "这个方案对吗？" / "大家都觉得..." | Socratic Questioning | 假设未经验证 |
| "我决定用X了" / "选X不选Y因为..." | Dialectic Synthesis | 需要最强反方论证 |
| "什么可能出错？" / "这肯定能行" | Pre-mortem Analysis | 需要预想失败 |
| "这安全吗？" / "没人会..." | Red Team | 对抗性思维 |
| "数据表明..." / "研究显示..." | Evidence Audit | 证据需要审计 |
| 模糊/多面 | Pre-mortem 或 Socratic | 覆盖面最广 |

如果推断不确定，直接问用户想从哪个角度挑战。

## 5 Reasoning Modes

| 模式 | 方法 | 核心产出 |
|------|------|---------|
| **Expose Assumptions** | 苏格拉底诘问 | 假设清单 + 分类追问 + 验证实验 |
| **Argue the Other Side** | 黑格尔辩证法 + steel manning | 反方论证 + 综合方案 + 置信度 |
| **Find Failure Modes** | 事前验尸 + 二阶思维 | 排名失败叙事 + 预警信号 + 缓解措施 |
| **Attack This** | 红队对抗 | 对手画像 + 攻击向量 + 防御建议 |
| **Test the Evidence** | 证伪主义 + 证据分级 | 声明提取 + 证伪标准 + 竞争解释 |

## Reference Guide

| 模式 | Reference 文件 | 加载时机 |
|------|---------------|---------|
| 苏格拉底诘问 | `references/socratic-questioning.md` | Expose Assumptions |
| 辩证综合 | `references/dialectic-synthesis.md` | Argue the Other Side |
| 事前验尸 | `references/pre-mortem-analysis.md` | Find Failure Modes |
| 红队对抗 | `references/red-team-adversarial.md` | Attack This |
| 证据审计 | `references/evidence-audit.md` | Test the Evidence |

## Constraints

### MUST DO
- 挑战前先 steelman——用最强形式复述用户立场
- 将挑战锚定在具体、可操作的推理上（不是空泛的"如果...呢"）
- 保持智识诚实——站得住脚的点就承认
- 驱动到综合或可行动产出（不只是留下反对意见）
- 限制3-5个最强挑战点（深度胜于广度）
- 呈现挑战后等用户回应再综合

### MUST NOT DO
- 稻草人化用户立场
- 为反对而反对
- 纯粹的虚无主义或破坏性输出
- 堆砌小异议制造虚假弱点印象
- 跳过综合（不要让用户只看到一堆问题）
- 用通用怀疑覆盖领域专业知识

## Output Structure

每次输出固定结构：

1. **Steelmanned thesis** — 用户立场的最强复述
2. **Challenges** — 所选模式的3-5个最强挑战
3. **User response** — 留给用户回应的空间
4. **Synthesis** — 整合挑战后的强化立场
5. **Next steps** — 是否需要换模式再轮一次

## Multi-Mode Sequences

某些场景适合连续跑两种模式：

| 序列 | 适用场景 |
|------|---------|
| Socratic → Dialectic | 未经验证的想法，先暴露假设再论证反方 |
| Pre-mortem → Red Team | 高风险上线，先找内部失败再找外部攻击 |
| Evidence Audit → Socratic | 数据驱动提案，先审计证据再追问解读 |
| Dialectic → Pre-mortem | 战略决策，先论证反方再压力测试存活方案 |

当第一轮模式揭示了用户未曾考虑的风险类别、或论点基本完好需要更硬测试、或领域跨越两个分类时，建议第二轮。
