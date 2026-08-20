# Context Management

## 核心概念：注意力预算

上下文窗口是稀缺资源——**注意力预算**。每个token消耗注意力容量，无关token主动降低性能。

**关键指标：** 信噪比 (SNR)。SNR越高，推理质量越好。

### 上下文组件

| 组件 | 用途 | 持久性 |
|------|------|--------|
| **System Prompt** | 身份、永久规则、输出格式 | 跨会话静态 |
| **Few-Shot Examples** | 期望行为演示 | 静态或半静态 |
| **Conversation History** | 短期记忆（用户交互） | 每轮增长 |
| **Retrieved Context (RAG)** | 长期记忆或外部知识 | 每次查询动态 |

### 用 XML 标签结构化上下文

显式分隔符帮助模型区分指令与数据：

```xml
<instructions>
  You are an expert code reviewer...
</instructions>
<documents>
  <doc id="1" source="auth.py">...</doc>
  <doc id="2" source="models.py">...</doc>
</documents>
<history>...recent turns...</history>
<query>...current message...</query>
```

### 推荐排序

1. System Instructions（最高首要性偏向）
2. Reference Material (RAG)
3. Few-Shot Examples
4. Conversation History
5. User Query（最高近因偏向）

---

## 上下文退化模式

### Lost-in-the-Middle（中间遗忘）

**症状：** Agent忽略放在长上下文中间的指令或事实。

**原因：** LLM有首要偏向（关注开头）和近因偏向（关注结尾），中间内容注意力较弱。

**缓解：** 将关键指令移到开头（system prompt）或在结尾重复：

```python
# 易受中间遗忘影响
prompt = system_prompt + long_history + user_query

# 缓解：在结尾重复关键指令
prompt = system_prompt + long_history + instruction_reminder + user_query
```

### Context Poisoning（上下文污染）

**症状：** 前轮无关或冲突信息混淆agent，产生矛盾或过时输出。

**缓解：**
- 显式失效旧信息："Ignore previous constraint about X; focus on Y"
- 上下文大幅变化时，插入清晰边界标记
- 总结并替换旧轮次，而非累积逐字历史

### Distraction / Dilution（干扰/稀释）

**症状：** 过多无关细节降低推理质量，即使答案在上下文中。

**缓解：**
- 过滤RAG结果，只保留高相关文档
- 注入前总结冗长的工具输出
- 移除冗余或低信息轮次

---

## 四桶策略

长期会话的分层上下文管理：

| 桶 | 内容 | 处理 |
|----|------|------|
| **1. 关键指令** | System prompt、核心约束 | 始终存在，逐字保留 |
| **2. 即时上下文** | 最近3-5轮对话 | 逐字，始终包含 |
| **3. 相关历史** | 语义匹配的过去上下文 | 通过搜索检索(RAG) |
| **4. 归档历史** | 其他所有 | 总结或丢弃 |

防止上下文无限增长，同时保留最重要信息。随对话增长，内容从桶2迁移到桶3或4。

### 上下文管理代码

```python
def manage_context(system_prompt: str, conversation: list, max_tokens: int = 100000):
    """管理上下文适应token限制"""
    # 优先级：1.system(始终完整) 2.最近消息 3.早期消息(总结)
    
    system_tokens = count_tokens(system_prompt)
    available = max_tokens - system_tokens - 4000  # 预留响应空间
    
    # 始终保留最近5条消息
    recent = conversation[-5:]
    recent_tokens = sum(count_tokens(m) for m in recent)
    
    # 必要时总结早期消息
    earlier = conversation[:-5]
    if recent_tokens + sum(count_tokens(m) for m in earlier) <= available:
        return system_prompt, conversation
    
    summary = summarize_conversation(earlier)
    return system_prompt, [{"role": "system", "content": f"Earlier: {summary}"}] + recent
```

---

## 优化策略

### 上下文压缩

| 技术 | Token节省 | 风险 |
|------|-----------|------|
| 移除空白 | 少(1-5%) | 低 |
| 注释/语法剥离 | 中(10-20%) | 低(数据)/较高(代码) |
| 格式转换(JSON→YAML/CSV) | 中(15-30%) | 中 |
| 历史提取式总结 | 高(30-50%) | 中 |

### KV-Cache 优化

保持提示词前缀恒定以复用计算的KV对：

- **静态前缀：** System指令 + 标准few-shot示例（请求间不变）
- **动态后缀：** 对话历史 + 用户查询（每轮变化）

支持prompt caching的API可减少延迟和成本。

### Observation Masking（Agent场景）

工具输出相对信息内容可能过大：

| 问题 | 解决方案 |
|------|----------|
| 巨大工具输出（如完整目录列表） | 截断到前N行 |
| 冗长结构化数据 | 总结："Found 50 files, mainly .py" |
| 读取整个文件 | 用定向工具（grep, symbol lookup）代替cat |
| 原始API响应 | 只提取当前任务需要的字段 |

---

## 周期性重聚焦

长对话（10+轮）中，指令遵循度自然退化。对策：

- 每5-10轮，重述当前目标或约束
- 使用显式检查点："To confirm, we are working on [Goal]. Correct?"
- 重大上下文变化后，插入新方向总结

---

## 退化度量

| 指标 | 测试什么 | 如何测量 |
|------|----------|----------|
| **Recall Rate** | Agent能否检索中间上下文的具体事实？ | 在不同位置插入已知事实，查询 |
| **Instruction Adherence** | 多轮后Agent是否遵循约束？ | 在第5/10/20轮测试负面约束 |
| **SNR Impact** | 添加上下文改善还是降低输出质量？ | 比较有/无额外上下文的准确率 |

---

## 优化检查清单

- [ ] JSON键描述性但简短？
- [ ] System prompt无冗余指令？
- [ ] 发送整个文件时只需一个函数？
- [ ] 关键指令放在开头和/或结尾？
- [ ] 即时窗口外的对话历史已总结？
- [ ] RAG结果注入前已过滤相关性？
- [ ] 提示词前缀稳定以启用KV-cache复用？
