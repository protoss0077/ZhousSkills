# Structured Outputs

## 方法对比

```
┌─────────────────┬──────────────┬──────────────┬──────────────┐
│                 │ Prompt-Based │  JSON Mode   │ Function Call│
├─────────────────┼──────────────┼──────────────┼──────────────┤
│ Reliability     │ ~ 中         │ ++ 高        │ +++ 很高     │
│ Flexibility     │ +++ 很高     │ ++ 高        │ + 中         │
│ Validation      │ --- 无       │ + 有         │ +++ 强       │
├─────────────────┼──────────────┼──────────────┼──────────────┤
│ 适用场景        │ 简单提取     │ 需要有效JSON │ 严格schema   │
│                 │ 灵活schema   │ 中等复杂度   │ 工具编排     │
│                 │ 快速原型     │ Claude/GPT   │ 类型安全解析 │
└─────────────────┴──────────────┴──────────────┴──────────────┘
```

---

## Prompt-Based 结构化输出

### 基本 JSON 请求

```
Extract the following information and return as JSON:
- person_name: string
- company: string  
- role: string
- email: string or null

Text: {text}

Return only valid JSON, no other text:
```

### 带 Schema 定义

```
Extract meeting information from the transcript.

Return JSON matching this schema:
{
  "meeting_title": "string - main topic",
  "date": "string - ISO 8601 or null",
  "attendees": ["array of strings"],
  "action_items": [
    {
      "task": "string",
      "assignee": "string",
      "due_date": "string - ISO 8601 or null"
    }
  ],
  "decisions": ["array of strings"]
}

Rules:
- Use null for fields not mentioned
- Use [] for empty lists
- Dates in ISO 8601 format
- Return ONLY JSON

Transcript: {transcript}
```

### 标签包裹技术

```
Analyze the code. Return in this format:

<analysis>
{
  "summary": "one sentence",
  "issues": [
    {
      "severity": "critical|high|medium|low",
      "type": "bug|security|performance|style",
      "location": "file:line",
      "description": "what's wrong",
      "suggestion": "how to fix"
    }
  ],
  "quality_score": 1-10
}
</analysis>

Code: {code}
```

解析：
```python
import re, json

def extract_tagged_json(response: str, tag: str = "analysis") -> dict:
    pattern = rf"<{tag}>\s*(.*?)\s*</{tag}>"
    match = re.search(pattern, response, re.DOTALL)
    if not match:
        raise ValueError(f"No <{tag}> tags found")
    return json.loads(match.group(1))
```

---

## JSON Mode

### Claude

```python
response = client.messages.create(
    model="claude-opus-4-5-20251101",
    max_tokens=1024,
    system="You are a JSON extraction assistant. Always respond with valid JSON only.",
    messages=[{
        "role": "user",
        "content": f"""Extract entities as JSON:
        - people: array of {{name, role}}
        - organizations: array of {{name, type}}
        
        Text: {text}"""
    }]
)
result = json.loads(response.content[0].text)
```

### OpenAI

```python
response = client.chat.completions.create(
    model="gpt-4-turbo-preview",
    response_format={"type": "json_object"},  # 强制JSON输出
    messages=[
        {"role": "system", "content": "Extract information as JSON."},
        {"role": "user", "content": f"Extract from: {text}"}
    ]
)
result = json.loads(response.choices[0].message.content)
```

### JSON Mode 最佳实践

| 实践 | 原因 |
|------|------|
| 描述预期schema | 模型需要知道结构 |
| 指定null处理 | "Use null for missing fields" |
| 定义数组行为 | "Return [] if none found" |
| 包含字段描述 | 提高提取准确性 |
| 添加类型注解 | "date: string in YYYY-MM-DD" |

---

## Function Calling / Tool Use

### Claude Tool Use

```python
tools = [{
    "name": "extract_contact",
    "description": "Extract contact info from text",
    "input_schema": {
        "type": "object",
        "properties": {
            "name": {"type": "string", "description": "Full name"},
            "email": {"type": "string", "description": "Email"},
            "phone": {"type": "string", "description": "E.164 format"},
            "company": {"type": "string"},
            "title": {"type": "string"}
        },
        "required": ["name"]
    }
}]

response = client.messages.create(
    model="claude-opus-4-5-20251101",
    max_tokens=1024,
    tools=tools,
    tool_choice={"type": "tool", "name": "extract_contact"},
    messages=[{"role": "user", "content": f"Extract from: {text}"}]
)

# 从 tool_use block 获取结构化数据
for block in response.content:
    if block.type == "tool_use":
        contact = block.input  # 已解析为 dict
```

### OpenAI Function Calling

```python
functions = [{
    "name": "analyze_sentiment",
    "description": "Analyze sentiment of feedback",
    "parameters": {
        "type": "object",
        "properties": {
            "sentiment": {"type": "string", "enum": ["positive", "negative", "neutral"]},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "key_phrases": {"type": "array", "items": {"type": "string"}}
        },
        "required": ["sentiment", "confidence"]
    }
}]

response = client.chat.completions.create(
    model="gpt-4-turbo-preview",
    messages=[{"role": "user", "content": f"Analyze: {feedback}"}],
    functions=functions,
    function_call={"name": "analyze_sentiment"}
)

result = json.loads(response.choices[0].message.function_call.arguments)
```

---

## Schema 设计模式

### 枚举约束

```json
{
  "type": "object",
  "properties": {
    "priority": {"type": "string", "enum": ["critical", "high", "medium", "low"]},
    "status": {"type": "string", "enum": ["open", "in_progress", "blocked", "resolved"]}
  }
}
```

### 嵌套对象

```json
{
  "type": "object",
  "properties": {
    "order": {
      "type": "object",
      "properties": {
        "id": {"type": "string"},
        "items": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "product_id": {"type": "string"},
              "quantity": {"type": "integer", "minimum": 1},
              "unit_price": {"type": "number", "minimum": 0}
            },
            "required": ["product_id", "quantity"]
          }
        }
      },
      "required": ["id", "items"]
    }
  }
}
```

### 条件字段

```json
{
  "type": "object",
  "properties": {
    "contact_method": {"type": "string", "enum": ["email", "phone", "mail"]},
    "email": {"type": "string"},
    "phone": {"type": "string"}
  },
  "allOf": [
    {"if": {"properties": {"contact_method": {"const": "email"}}}, "then": {"required": ["email"]}},
    {"if": {"properties": {"contact_method": {"const": "phone"}}}, "then": {"required": ["phone"]}}
  ]
}
```

---

## 验证

### Pydantic (Python)

```python
from pydantic import BaseModel, Field, validator
from typing import Optional, List
from enum import Enum

class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class CodeIssue(BaseModel):
    severity: Severity
    type: str = Field(..., pattern="^(bug|security|performance|style)$")
    location: str
    description: str = Field(..., min_length=10, max_length=500)
    suggestion: Optional[str] = None

class CodeAnalysis(BaseModel):
    summary: str = Field(..., max_length=200)
    issues: List[CodeIssue]
    quality_score: int = Field(..., ge=1, le=10)

def parse_analysis(llm_response: str) -> CodeAnalysis:
    data = json.loads(llm_response)
    return CodeAnalysis(**data)
```

### Zod (TypeScript)

```typescript
import { z } from 'zod';

const CodeIssueSchema = z.object({
    severity: z.enum(['critical', 'high', 'medium', 'low']),
    type: z.enum(['bug', 'security', 'performance', 'style']),
    location: z.string(),
    description: z.string().min(10).max(500),
    suggestion: z.string().optional(),
});

const CodeAnalysisSchema = z.object({
    summary: z.string().max(200),
    issues: z.array(CodeIssueSchema),
    quality_score: z.number().int().min(1).max(10),
});

function parseAnalysis(response: string): z.infer<typeof CodeAnalysisSchema> {
    return CodeAnalysisSchema.parse(JSON.parse(response));
}
```

### 重试与纠正

```python
def get_structured_output(prompt: str, schema: dict, max_retries: int = 3) -> dict:
    """获取结构化输出，验证失败时自动重试"""
    for attempt in range(max_retries):
        response = llm.complete(prompt)
        try:
            data = json.loads(response)
            validate(data, schema)
            return data
        except (json.JSONDecodeError, ValidationError) as e:
            error_msg = format_error(e)
        
        if attempt < max_retries - 1:
            prompt = f"""Your previous response had error: {error_msg}
Please fix. Return valid JSON matching the schema.

Original request: {prompt}"""
    
    raise ValueError(f"Failed after {max_retries} attempts")
```

---

## 常见陷阱

| 陷阱 | 问题 | 解决方案 |
|------|------|----------|
| 提示词无schema | 模型发明结构 | 始终指定预期schema |
| 模糊字段名 | 提取不一致 | 用描述性名称+示例 |
| 缺少null处理 | 可选字段报错 | 显式说明 "null if not found" |
| 复杂嵌套 | 输出不一致 | 尽量扁平化 |
| 无验证 | 静默失败 | 始终用 Pydantic/Zod 验证 |
| Schema过大 | token浪费+困惑 | 拆分为多次调用 |
