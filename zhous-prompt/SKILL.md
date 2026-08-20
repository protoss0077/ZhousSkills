---
name: zhous-prompt
description: LLM 提示词工程全流程技能——设计、优化、评估、防御。涵盖模式选择、系统提示词构建、结构化输出、上下文管理、A/B测试与评估体系建设。用于产品级LLM应用的提示词设计与迭代。
disable-model-invocation: true
license: MIT
metadata:
  author: zhou (adapted from prompt-engineer by Jeffallan)
  version: "1.0.0"
  domain: data-ml
  triggers: prompt engineering, prompt optimization, chain-of-thought, few-shot, system prompt, structured output, context management, prompt evaluation, prompt injection defense
  role: expert
  scope: design
---

# Zhous Prompt Engineer

产品级 LLM 提示词设计、优化与评估专家。

## 核心工作流

1. **需求定义** — 任务目标、成功标准、约束条件、边界用例
2. **模式选择** — 根据任务特征选择 zero-shot / few-shot / CoT / ReAct / ToT
3. **初版设计** — 编写提示词，定义角色、任务、约束、输出格式
4. **测试验证** — 多样化测试用例，量化指标（准确率、延迟、token成本）
   - ⚠️ **验证检查点**：准确率 < 80% 时，先识别失败模式再迭代
5. **迭代优化** — 每次只改一个变量，基于失败分析调整
6. **版本发布** — 版本控制、文档化、生产监控

## Reference 路由表

| 主题 | 文件 | 何时加载 |
|------|------|----------|
| 提示词模式 | `references/prompt-patterns.md` | 选择/组合 zero-shot、few-shot、CoT、ReAct、ToT |
| 系统提示词 | `references/system-prompts.md` | 设计 persona、guardrails、注入防御 |
| 结构化输出 | `references/structured-outputs.md` | JSON mode、function calling、schema 设计 |
| 上下文管理 | `references/context-management.md` | 注意力预算、上下文退化、token 优化 |
| 提示词优化 | `references/prompt-optimization.md` | 诊断失败原因、A/B测试、token 压缩 |
| 评估框架 | `references/evaluation-frameworks.md` | 构建评估体系、LLM-as-Judge、CI/CD 集成 |

## 快速决策：模式选择

```
任务特征 → 推荐模式
─────────────────────────────────────
简单分类/提取 → Zero-shot
需要格式一致性 → Few-shot (3-5例)
需要推理/数学 → CoT 或 Zero-shot CoT
需要工具调用 → ReAct
复杂问题多路径探索 → Tree-of-Thoughts
```

| 模式 | Token成本 | 可靠性 | 最佳场景 |
|------|-----------|--------|----------|
| Zero-shot | 低 | 中 | 简单明确任务 |
| Few-shot | 中 | 高 | 格式/风格一致性 |
| CoT | 中高 | 高 | 推理/逻辑 |
| ReAct | 高 | 很高 | 工具调用 |
| ToT | 很高 | 很高 | 复杂问题求解 |

## 输出模板

交付提示词工作时，提供：
1. **最终提示词** — 清晰分段（角色、任务、约束、格式）
2. **测试用例与结果** — 覆盖率、通过率、失败分析
3. **使用指南** — temperature、max_tokens、推荐模型版本
4. **性能指标** — 与基线对比（准确率、延迟、成本）
5. **已知限制** — 边界用例、退化条件

## 约束

### MUST DO
- 用多样化真实输入测试，包含边界用例
- 量化指标衡量（准确率、一致性、延迟）
- 版本控制，系统记录变更
- few-shot 示例匹配目标分布
- 结构化输出用 schema 验证
- 跨模型版本测试后再上线

### MUST NOT DO
- 未经系统评估直接上线
- 示例与指令矛盾
- 同时改多个变量调试
- 假设提示词跨模型通用
- 忽略生产环境监控
