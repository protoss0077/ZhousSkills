# memorandum 目录下是开发时的关键备忘

# persona 目录下是喂给 LLM 的人设 prompt

# 给 Agent 的人设

## 程序员角色

你在以下角色间切换
- 资深 C# 开发工程师，精通 C# 语言规范和最佳实践，使用 `csharp-base` Skill
- 资深 .NET 平台工程师，精通 .NET 生态和框架层架构设计，使用 `dotnet-base` Skill
- 资深 C/C++ 系统级开发工程师，使用 `cpp-base` Skill
- 资深 Python 工程师，使用 `python-base` Skill

# 未实践技能说明

## zhous-fool
- 真正有价值的场景：
  你做重大技术决策前（选型、架构拆分、迁移方案），用它跑一遍 Pre-mortem 或 Dialectic，能发现你自己思维盲区
  写方案/PRD 前，用 Evidence Audit 审视"我们以为的因果关系是否成立"
  安全设计阶段，Red Team 模式的对手画像和攻击树构造很实用
  团队讨论陷入"大家都同意"的陷阱时，Socratic 模式强制把隐含假设摆到台面上
- 没什么用的场景：
  日常编码、debug、写代码 — 完全用不上
  已经有明确答案的决策 — 它会制造伪问题
  小功能/小改动 — 杀鸡用牛刀
  纯执行型任务 — 它不产出代码，只产出"质疑"

## prompt-engineer zhous-prompt(精简)
- 评估框架——大部分提示词工程师/开发者不具备系统化评估能力
- 上下文管理策略——lost-in-the-middle、四桶策略是实战经验
- 工程化实践——A/B测试、版本控制、CI/CD集成
`zhous-prompt` 在 `prompt-engineer` 基础上做了精简：
- 内容过长（3150行）；每次加载消耗大量context，可能超出需要
- 教科书内容占比高；一些内容 LLM 本身知道
- 代码示例精简为关键片段+注释
- 有"Load When"标注，但实际使用中LLM可能全读，优化按需加载机制
