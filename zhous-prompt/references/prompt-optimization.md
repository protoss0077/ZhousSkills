# Prompt Optimization

## 优化循环

```
┌──────────────────────────────────────────────────────────────┐
│    ┌──────────┐     ┌──────────┐     ┌──────────┐           │
│    │ Baseline │────▶│ Measure  │────▶│ Diagnose │           │
│    └──────────┘     └──────────┘     └────┬─────┘           │
│         ▲                                  │                 │
│         │         ┌──────────┐             │                 │
│         └─────────│  Change  │◀────────────┘                 │
│                   │ One Var  │                               │
│                   └──────────┘                               │
└──────────────────────────────────────────────────────────────┘

⚠️ 关键规则：每次只改一个变量。多变量同时改无法识别哪个生效。
```

---

## 建立基线

### 基线文档模板

```markdown
## Prompt Baseline Document

### Version: v1.0.0 | Date: YYYY-MM-DD | Model: claude-opus-4-5-20251101

### Task Definition
[What should the prompt accomplish?]

### Success Criteria
- Primary: [e.g., accuracy >= 95%]
- Secondary: [e.g., latency < 2s, cost < $0.01/request]

### Test Set
- Size: [number]
- Source: [how collected]
- Categories: [breakdown]

### Baseline Results
| Metric | Value | Target |
|--------|-------|--------|
| Accuracy | 82% | 95% |
| Latency | 1.8s | <2s |
| Tokens | 450 | <300 |
```

### 代表性测试集

```python
def create_test_set(task_type: str, size: int = 100) -> list:
    """创建多样化测试集"""
    categories = {
        "typical": 0.60,      # 常见用例 60%
        "edge_case": 0.20,    # 边界条件 20%
        "adversarial": 0.10,  # 棘手输入 10%
        "malformed": 0.10,    # 无效/异常输入 10%
    }
    test_cases = []
    for cat, prop in categories.items():
        test_cases.extend(generate_cases(task_type, cat, int(size * prop)))
    return test_cases
```

---

## 诊断框架

### 失败类型分析

| 失败类型 | 症状 | 常见原因 |
|----------|------|----------|
| **格式错误** | 结构错误、字段缺失 | 格式说明不清、无示例 |
| **幻觉** | 编造事实、错误答案 | 缺乏基础、指令模糊 |
| **不一致** | 同输入不同输出 | 指令模糊、temperature高 |
| **过度冗长** | 解释太多 | 无长度约束、受众错误 |
| **性能不足** | 准确率低 | 模式选择错误、上下文不足 |
| **边界失败** | 异常输入崩溃 | 缺少约束处理 |

### 诊断检查清单

```markdown
## 1. 指令清晰度
- [ ] 任务是否明确定义？
- [ ] 约束是否显式？
- [ ] 输出格式是否指定？

## 2. 上下文充分性
- [ ] 模型是否有所有必要信息？
- [ ] 示例是否代表真实输入？
- [ ] 领域知识假设是否正确？

## 3. 边界用例覆盖
- [ ] 空输入？
- [ ] 最大长度输入？
- [ ] 无效/格式错误输入？
- [ ] 模糊情况？

## 4. 指令冲突
- [ ] 是否有指令相互矛盾？
- [ ] 示例是否匹配指令？
- [ ] 约束是否可同时满足？
```

### 错误分析

```python
def analyze_failures(results: list) -> dict:
    """分类分析提示词失败"""
    analysis = {"total": len(results), "passed": 0, "failed": 0, 
                "failure_categories": {}, "examples": []}
    
    for r in results:
        if r["passed"]:
            analysis["passed"] += 1
        else:
            analysis["failed"] += 1
            cat = categorize_failure(r)
            analysis["failure_categories"][cat] = analysis["failure_categories"].get(cat, 0) + 1
            # 保留每类前3个示例
            if len([e for e in analysis["examples"] if e["category"] == cat]) < 3:
                analysis["examples"].append({
                    "category": cat, "input": r["input"],
                    "expected": r["expected"], "actual": r["actual"],
                    "hypothesis": generate_hypothesis(r)
                })
    return analysis
```

---

## 优化技术

### 1. 指令精炼

**问题：** 模糊指令导致输出不一致。

```
# Before (模糊)
Summarize this article. {article}

# After (具体)
Summarize in exactly 2-3 sentences. Focus on main conclusion and 
key evidence. No quotes or specific numbers unless essential.
Write for general audience.

Article: {article}
Summary:
```

### 2. 约束收紧

```
# Before
Extract email addresses. {text}

# After  
Extract valid emails as JSON array of strings.
- Return [] if none found
- Only properly formatted (user@domain.tld)
- Deduplicate, sort alphabetically

Text: {text}
Emails:
```

### 3. 示例校准

```python
def calibrate_examples(example_pool: list, real_inputs: list, k: int = 5) -> list:
    """选择匹配真实输入分布的示例"""
    real_clusters = cluster_by_embedding(real_inputs, n_clusters=k)
    calibrated = []
    for center in real_clusters:
        best = max(example_pool, key=lambda ex: cosine_similarity(embed(ex["input"]), center))
        calibrated.append(best)
    return calibrated
```

### 4. 输出脚手架

```
# Before
Analyze code for security issues.

# After
Analyze using this structure:

## Summary
[One sentence]

## Issues Found
For each:
- **Severity:** Critical/High/Medium/Low
- **Location:** file:line
- **Description:** What's wrong
- **Fix:** How to remediate

## Recommendation
[Overall assessment]

Code: {code}
```

---

## Token 优化

### 缩减策略

| 策略 | 节省 | 风险 | 使用时机 |
|------|------|------|----------|
| 移除冗余指令 | 10-20% | 低 | 始终 |
| 缩短示例 | 20-40% | 中 | token受限时 |
| 用缩写/符号 | 5-15% | 中 | 技术受众 |
| 压缩上下文 | 30-50% | 高 | 超长输入 |
| 切换zero-shot | 40-60% | 高 | 简单任务 |

### 前后对比

```
# Before (180 tokens)
You are a helpful assistant that specializes in analyzing customer feedback
and extracting sentiment information. Your task is to read the customer
review provided below and determine whether the overall sentiment...

# After (45 tokens)
Classify sentiment as: positive, negative, or neutral.
Reply with one word only.

Review: {review}
Sentiment:
```

### Token 测量

```python
import tiktoken

def compare_tokens(v1: str, v2: str, model: str = "gpt-4") -> dict:
    enc = tiktoken.encoding_for_model(model)
    t1, t2 = len(enc.encode(v1)), len(enc.encode(v2))
    return {"v1": t1, "v2": t2, "diff": t1-t2, "reduction_%": (t1-t2)/t1*100}
```

---

## A/B 测试

```python
class PromptABTest:
    """A/B测试框架"""
    
    def __init__(self, prompt_a: str, prompt_b: str, test_cases: list):
        self.prompt_a, self.prompt_b, self.test_cases = prompt_a, prompt_b, test_cases
    
    def run(self, sample_size: int = 100) -> dict:
        import random
        results_a, results_b = [], []
        
        for case in random.sample(self.test_cases, sample_size):
            # 随机化顺序避免位置偏向
            if random.random() < 0.5:
                results_a.append(self.evaluate(self.prompt_a, case))
                results_b.append(self.evaluate(self.prompt_b, case))
            else:
                results_b.append(self.evaluate(self.prompt_b, case))
                results_a.append(self.evaluate(self.prompt_a, case))
        
        return self.analyze(results_a, results_b)
    
    def analyze(self, scores_a: list, scores_b: list) -> dict:
        from scipy import stats
        t_stat, p_value = stats.ttest_ind(scores_a, scores_b)
        return {
            "mean_a": sum(scores_a)/len(scores_a),
            "mean_b": sum(scores_b)/len(scores_b),
            "p_value": p_value,
            "significant": p_value < 0.05,
            "winner": "a" if sum(scores_a) > sum(scores_b) else "b"
        }
```

---

## 版本控制

### 版本注册表

```yaml
# prompt_registry.yaml
prompts:
  sentiment_classifier:
    current: v2.1.0
    versions:
      v2.1.0:
        file: prompts/sentiment/v2.1.0.txt
        date: 2024-02-15
        metrics: {accuracy: 0.94, latency_p50: 1.0s}
        changes:
          - Optimized examples for edge cases
          - Reduced tokens by 30%
        status: production
      v2.0.0:
        file: prompts/sentiment/v2.0.0.txt
        date: 2024-02-01
        metrics: {accuracy: 0.89, latency_p50: 1.1s}
        status: deprecated
```

### 变更记录

```markdown
## Prompt Change: v2.0.0 → v2.1.0

### Problem
Accuracy dropped to 85% on sarcastic reviews.

### Hypothesis
Examples don't include sarcastic tone.

### Changes
1. Added 2 sarcastic examples
2. Added: "Consider tone and context, not just words"
3. Removed verbose paragraph (token optimization)

### Results
| Metric | v2.0.0 | v2.1.0 | Change |
|--------|--------|--------|--------|
| Overall | 89% | 94% | +5% |
| Sarcasm | 62% | 91% | +29% |
| Tokens | 156 | 109 | -30% |
```

---

## 优化决策树

```
提示词表现不佳
└── 失败模式是什么？
    ├── 格式问题 → 添加输出脚手架 / 添加示例
    ├── 内容错误 → 改进指令 / 添加上下文 / 用CoT
    └── 不一致 → 添加示例 / 降低temperature / 添加约束
```

---

## 常见错误

| 错误 | 为什么错 | 正确做法 |
|------|----------|----------|
| 一次改多个 | 无法识别哪个有效 | 每次改一个 |
| 在测试集上训练 | 过拟合 | 留出验证集 |
| 先优化边界 | 可能损害常见用例 | 先修常见情况 |
| 忽略延迟/成本 | 生产约束重要 | 追踪所有指标 |
| 无基线 | 无法证明改进 | 始终先测量 |
| 跳过失败分析 | 症状vs根因 | 先诊断再改 |
