# Prompt Patterns

## 模式选择决策树

```
任务特征
├── 简单/常见任务 → Zero-shot
├── 需要推理 → CoT 或 Few-shot
└── 需要行动/工具 → ReAct
    └── 复杂多路径 → Tree-of-Thoughts
```

---

## Zero-Shot

**适用：** 分类、提取、格式化等模型有强先验知识的简单任务。
**不适用：** 复杂推理、领域特定格式、需要特定输出结构。

### 基本结构

```
<role>You are a [specific role].</role>

<task>[Clear, specific instruction]</task>

<constraints>
- [Constraint 1]
- [Constraint 2]
</constraints>

<input>{user_content}</input>

<output_format>[Expected format]</output_format>
```

### 示例：情感分类

```
You are a sentiment analysis expert.

Classify the following customer review as POSITIVE, NEGATIVE, or NEUTRAL.
Respond with only the classification label.

Review: "{review_text}"

Classification:
```

### 最佳实践
1. **任务具体** — 避免模糊指令
2. **指定格式** — 明确告诉模型返回什么
3. **包含约束** — "不要做什么"与"做什么"同等重要
4. **角色引导** — "You are an expert..." 提升质量

---

## Few-Shot

**适用：** 需要特定输出格式、领域推理、一致风格。
**不适用：** 简单任务（token浪费）、需要创造力的任务。

### 基本结构

```
<task>[Task description]</task>

<examples>
Input: [example 1 input]
Output: [example 1 output]

Input: [example 2 input]
Output: [example 2 output]
</examples>

<input>{actual_input}</input>

Output:
```

### 示例选择策略

| 策略 | 描述 | 适用场景 |
|------|------|----------|
| 多样化 | 覆盖不同类别 | 分类任务 |
| 相似性 | 匹配输入类型 | 格式一致 |
| 递增复杂度 | 从简到繁 | 复杂推理 |
| 边界用例 | 包含极端情况 | 鲁棒性 |

### 选择指南
- **3-5个示例** 通常最优（平衡引导与token成本）
- **匹配分布** — 示例代表真实输入
- **顺序重要** — 最近的示例影响更大
- **包含边界** — 展示如何处理异常输入

### 动态选择（代码）

```python
def select_examples(query: str, example_pool: list, k: int = 3) -> list:
    """基于embedding相似度选择最相关示例"""
    query_embedding = embed(query)
    scored = [(cosine_similarity(query_embedding, ex.embedding), ex) 
              for ex in example_pool]
    scored.sort(reverse=True)
    return [ex for _, ex in scored[:k]]
```

---

## Chain-of-Thought (CoT)

**适用：** 数学、逻辑推理、多步分析、调试、规划。
**不适用：** 简单事实回忆、创意生成。

### Zero-Shot CoT

直接添加 "Let's think step by step"：

```
Solve the following problem step by step:

{problem}

Let's work through this systematically:
```

### 结构化 CoT

```
Analyze the problem and solve it step by step.

Problem: {problem}

## Step 1: Understand the problem
[What are we trying to find?]

## Step 2: Identify relevant information
[What data do we have?]

## Step 3: Plan the approach
[What method will we use?]

## Step 4: Execute the solution
[Work through the calculations]

## Step 5: Verify the answer
[Check if the answer makes sense]

Final Answer:
```

### CoT 变体

| 变体 | 技术 | 适用场景 |
|------|------|----------|
| Zero-shot CoT | "Think step by step" | 快速推理 |
| Manual CoT | 显式步骤示例 | 复杂领域问题 |
| Self-consistency | 多路径生成+投票 | 高风险决策 |
| Least-to-most | 分解为子问题 | 复杂多部分问题 |

---

## ReAct (Reasoning + Acting)

**适用：** 需要外部工具、信息检索、迭代问题解决。
**不适用：** 纯文本生成、简单问答。

### 结构

```
You are an assistant that solves problems by thinking and taking actions.

Available tools:
- search(query): Search the web
- calculate(expression): Evaluate math
- lookup(term): Look up a fact

Respond in this format:
Thought: [Your reasoning]
Action: [tool_name(parameters)]
Observation: [Result - provided by system]
... (repeat as needed)
Thought: I now have enough information.
Answer: [Final answer]

Question: {user_question}
```

### 实现模式

```python
def react_loop(question: str, tools: dict, max_iterations: int = 10) -> str:
    """执行 ReAct 推理循环"""
    context = f"Question: {question}\n\n"
    
    for i in range(max_iterations):
        response = llm.complete(REACT_PROMPT + context)
        thought, action = parse_react_response(response)
        context += f"Thought: {thought}\n"
        
        if action.startswith("Answer:"):
            return action.replace("Answer:", "").strip()
        
        tool_name, params = parse_action(action)
        observation = tools[tool_name](*params)
        context += f"Action: {action}\nObservation: {observation}\n\n"
    
    return "Max iterations reached."
```

---

## Tree-of-Thoughts (ToT)

**适用：** 需要探索多路径的复杂问题、创意问题解决、战略规划。
**不适用：** 简单任务、时间敏感、token预算有限。

### 结构

```
Problem: {complex_problem}

## Generate Candidate Approaches

### Approach A: [First strategy]
- Pros: [advantages]
- Cons: [disadvantages]
- Estimated success: [low/medium/high]

### Approach B: [Second strategy]
...

## Evaluate and Select
Based on analysis, Approach [X] is most promising because [reasoning].

## Execute Selected Approach
[Detailed execution]

## Verify Solution
[Check if solution meets requirements]
```

---

## 模式对比速查

```
┌────────────┬──────────┬────────────┬─────────────┬──────────────┐
│ Pattern    │ Tokens   │ Complexity │ Reliability │ Best For     │
├────────────┼──────────┼────────────┼─────────────┼──────────────┤
│ Zero-shot  │ Low      │ Low        │ Medium      │ Simple tasks │
│ Few-shot   │ Medium   │ Medium     │ High        │ Format/style │
│ CoT        │ Med-High │ Medium     │ High        │ Reasoning    │
│ ReAct      │ High     │ High       │ Very High   │ Tool usage   │
│ ToT        │ Very High│ Very High  │ Very High   │ Complex      │
└────────────┴──────────┴────────────┴─────────────┴──────────────┘
```

---

## 模式组合

### Few-Shot + CoT

```
Solve math word problems by showing your work.

Example 1:
Problem: If a train travels 60 mph for 2.5 hours, how far?
Solution:
- Distance = Speed × Time = 60 × 2.5 = 150 miles
Answer: 150 miles

Example 2:
Problem: 20% off sale, item costs $45, sale price?
Solution:
- Discount = $45 × 0.20 = $9
- Sale Price = $45 - $9 = $36
Answer: $36

Problem: {new_problem}
Solution:
```

### ReAct + CoT

```
Thought: Let me break this down step by step.
First, I need to understand what information I'm looking for...
[reasoning]
Based on this analysis, I should search for...
Action: search("specific query")
```
