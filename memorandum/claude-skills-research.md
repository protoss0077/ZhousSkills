---
AIGC:
    Label: "1"
    ContentProducer: 001191110102MACQD9K64018705
    ProduceID: 3436413628463923_0-data_volume/7666910931246547246-files/所有对话/主对话/claude-skills-research.md
    ReservedCode1: ""
    ContentPropagator: 001191110102MACQD9K64028705
    PropagateID: 3436413628463923#1787069814050
    ReservedCode2: ""
---
# Claude Code Skills 调研清单

> 调研范围：skills.sh、skillsdirectory.com、claude-plugins.dev、GitHub 社区仓库
> 调研日期：2026-08-15
> 用途：逐个考察，择优纳入本地开发团队 Skill 体系

---

## 一、C++ 相关 Skills Top 10

| # | Skill 名称 | 覆盖维度 | 来源 | 地址 / 安装方式 | 简要说明 |
|---|-----------|---------|------|----------------|---------|
| 1 | **memory-safety-patterns** | 安全、编码规范 | GitHub (wshobson/agents) | `https://github.com/wshobson/agents` | 内存安全模式：RAII、智能指针策略、缓冲区溢出防护 |
| 2 | **C++ Pro** | 编码规范、系统开发 | GitHub (Jeffallan/claude-skills) | `https://github.com/Jeffallan/claude-skills` | 全面 C++ 开发技能，覆盖现代 C++ 最佳实践 |
| 3 | **Embedded Systems** | 系统开发、性能优化 | GitHub (Jeffallan/claude-skills) | 同上 | 嵌入式系统开发：资源约束、实时性、硬件抽象 |
| 4 | **ARM Cortex Expert** | 系统开发、性能优化 | GitHub (sickn33/antigravity-awesome-skills) | `https://github.com/sickn33/antigravity-awesome-skills` | ARM Cortex 架构专家级开发技能 |
| 5 | **Zephyr Agent Skills** | 系统开发、并发 | GitHub (beriberikix/zephyr-agent-skills) | `https://github.com/beriberikix/zephyr-agent-skills` | Zephyr RTOS 开发：线程调度、IPC、驱动开发 |
| 6 | **bash-defensive-patterns** | 安全、系统开发 | GitHub (wshobson/agents) | `https://github.com/wshobson/agents` | 防御性编程模式：输入校验、错误处理、边界检查 |
| 7 | **debugging-strategies** | 编码规范、性能优化 | GitHub (wshobson/agents) | 同上 | C/C++ 调试策略：GDB/LLDB、内存泄漏检测、性能分析 |
| 8 | **codebase-audit** | 编码规范、安全 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | 代码库审计：代码质量、安全漏洞、架构合规检查 |
| 9 | **code-review** | 编码规范、安全 | GitHub (levnikolaevich/claude-code-skills) | 同上 | 代码审查：风格一致性、逻辑缺陷、最佳实践检查 |
| 10 | **security-guidance** | 安全权限 | GitHub (levnikolaevich/claude-code-skills) | 同上 | 安全指导：CWE Top 25、OWASP、安全编码规范 |

---

## 二、C# 相关 Skills Top 10

| # | Skill 名称 | 覆盖维度 | 来源 | 地址 / 安装方式 | 简要说明 |
|---|-----------|---------|------|----------------|---------|
| 1 | **router (游戏开发)** | 系统开发、性能优化 | skills.sh | `https://skills.sh` 搜索 "router game development" | Unity/游戏开发路由，高性能场景设计 |
| 2 | **Unity C# Scripting** | 系统开发、并发 | skills.sh | `https://skills.sh` 搜索 "Unity C# Scripting" | Unity 引擎 C# 脚本：协程、线程安全、性能优化 |
| 3 | **codebase-audit** | 编码规范、安全 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | .NET 代码库审计 |
| 4 | **code-review** | 编码规范 | GitHub (levnikolaevich/claude-code-skills) | 同上 | C# 代码审查：命名规范、LINQ 用法、async/await 模式 |
| 5 | **security-guidance** | 安全权限 | GitHub (levnikolaevich/claude-code-skills) | 同上 | .NET 安全指导：注入防护、认证授权、数据保护 |
| 6 | **feature-dev** | 系统开发 | skillsdirectory.com | `https://skillsdirectory.com` 搜索 "feature-dev" | 特性开发工作流：需求分析→实现→测试 |
| 7 | **compound-engineering** | 系统开发、编码规范 | skillsdirectory.com | 同上 | 复合工程模式：组件化、依赖注入、模块化架构 |
| 8 | **code-refactoring** | 编码规范、性能优化 | skills.sh | `https://skills.sh` 搜索 "code-refactoring" | 重构技能：模式识别、代码简化、性能优化重构 |
| 9 | **database-design** | 系统开发 | skillsdirectory.com | `https://skillsdirectory.com` 搜索 "database-design" | 数据库设计：EF Core、SQL Server、架构设计 |
| 10 | **pr-review-toolkit** | 编码规范、安全 | skills.sh | `https://skills.sh` 搜索 "pr-review-toolkit" | PR 审查工具包：自动化检查、质量门禁 |

---

## 三、Python 相关 Skills Top 10

| # | Skill 名称 | 覆盖维度 | 来源 | 地址 / 安装方式 | 简要说明 |
|---|-----------|---------|------|----------------|---------|
| 1 | **python-development** | 编码规范、系统开发 | skills.sh | `https://skills.sh` 搜索 "python-development" | Python 全栈开发：类型注解、包管理、测试策略 |
| 2 | **security-guidance** | 安全权限 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | Python 安全：依赖漏洞、注入防护、沙箱隔离 |
| 3 | **backend-development** | 系统开发、并发 | skills.sh | `https://skills.sh` 搜索 "backend-development" | 后端开发：FastAPI/Django、异步IO、并发模型 |
| 4 | **codebase-audit** | 编码规范、安全 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | Python 代码库审计 |
| 5 | **debugging-strategies** | 编码规范、性能优化 | GitHub (wshobson/agents) | `https://github.com/wshobson/agents` | Python 调试：pdb、内存分析、性能 profiler |
| 6 | **openapi-spec-generation** | 系统开发、编码规范 | skillsdirectory.com | `https://skillsdirectory.com` 搜索 "openapi-spec-generation" | OpenAPI 规范生成：接口设计、文档自动化 |
| 7 | **dependency-upgrade** | 安全、系统开发 | skillsdirectory.com | 同上 | 依赖升级：安全补丁评估、兼容性检查 |
| 8 | **architecture-decision-records** | 系统开发、编码规范 | skills.sh | `https://skills.sh` 搜索 "architecture-decision-records" | ADR 架构决策记录管理 |
| 9 | **sast-configuration** | 安全权限 | skillsdirectory.com | `https://skillsdirectory.com` 搜索 "sast-configuration" | 静态分析配置：bandit、pylint、mypy 规则定制 |
| 10 | **code-review** | 编码规范 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | Python 代码审查：PEP 8、pythonic 风格、类型安全 |

---

## 四、通用安全与性能优化 Skills Top 10

| # | Skill 名称 | 覆盖维度 | 来源 | 地址 / 安装方式 | 简要说明 |
|---|-----------|---------|------|----------------|---------|
| 1 | **security-guidance** | 安全权限 | GitHub (levnikolaevich/claude-code-skills) | `https://github.com/levnikolaevich/claude-code-skills` | 多语言安全指导，覆盖 CWE/OWASP |
| 2 | **code-review** | 编码规范、安全 | GitHub (levnikolaevich/claude-code-skills) | 同上 | 通用代码审查，语言无关的安全检查 |
| 3 | **codebase-audit** | 安全、编码规范 | GitHub (levnikolaevich/claude-code-skills) | 同上 | 全代码库安全审计 |
| 4 | **squire** (327 skills) | 全维度 | GitHub (eddiebelaval/squire) | `https://github.com/eddiebelaval/squire` | 327 个技能集合，含安全/性能/规范全维度 |
| 5 | **elevate** | 性能优化、编码规范 | skills.sh | `https://skills.sh` 搜索 "elevate" | 代码质量提升：复杂度降低、性能优化 |
| 6 | **claude-harden-plugin** | 安全权限 | GitHub (Calvin-LLC/claude-harden-plugin) | `https://github.com/Calvin-LLC/claude-harden-plugin` | OWASP Top 10:2025 安全审计插件 |
| 7 | **Y.Skill** | 安全、性能 | claude-plugins.dev | `https://claude-plugins.dev` 搜索 "Y.Skill" | 综合安全与性能优化技能 |
| 8 | **Project CodeGuard** | 安全权限 | 独立站点 | `https://project-codeguard.org/claude-code-skill-plugin` | CoSAI 联盟开源项目，持续安全监控 |
| 9 | **deepgrade** | 编码规范、性能优化 | skillsdirectory.com | `https://skillsdirectory.com` 搜索 "deepgrade" | 深度代码评估与优化建议 |
| 10 | **center-audit** | 安全、编码规范 | skills.sh | `https://skills.sh` 搜索 "center-audit" | 中心化审计：合规检查、安全扫描报告 |

---

## 五、考察优先级建议

### 第一梯队（立即考察）
- `codebase-audit` / `code-review` / `security-guidance` — 三件套，编码规范+安全基础
- `claude-harden-plugin` — OWASP 2025 安全审计
- `squire` — 327 skills 大集合，可能一站式解决

### 第二梯队（按需考察）
- C++ 专项：`memory-safety-patterns`、`Zephyr Agent Skills`（如果做嵌入式/实时系统）
- C# 专项：`Unity C# Scripting`、`compound-engineering`
- Python 专项：`backend-development`、`sast-configuration`

### 第三梯队（补充考察）
- `Project CodeGuard` — 持续安全监控
- `deepgrade` — 代码质量评估
- `architecture-decision-records` — 架构管理

---

## 六、参考资源入口

| 平台 | 地址 | 说明 |
|------|------|------|
| skills.sh | https://skills.sh | 120万+安装量排行 |
| skillsdirectory.com | https://skillsdirectory.com | 3.6万 skills，安全扫描评分 |
| claude-plugins.dev | https://claude-plugins.dev | 社区插件市场 |
| anthropics/skills | https://github.com/anthropics/skills | 官方仓库 |
| levnikolaevich/claude-code-skills | https://github.com/levnikolaevich/claude-code-skills | 18 个独立 skill |

---

> 本内容由 Coze AI 生成，请遵循相关法律法规及《人工智能生成合成内容标识办法》使用与传播。
