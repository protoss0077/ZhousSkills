# JSON 字段规范

## 设计原则

1. **平铺**：除 `assumptions` / `pages` / `buckets` / `pseudo_interactions` 四个列表外，全部单层 key-value
2. **可扩展**：带 `schema_version`；新增字段不破坏旧文件；未知字段保留不丢弃
3. **必填少**：能推出来的不设必填
4. **人可读**：值是自然语言，不是枚举代号堆砌

---

## 一、project.json

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `schema_version` | string | ✅ | `"0.2"` |
| `project_name` | string | ✅ | 项目名，用于目录和标题 |
| `source_description` | string | ✅ | 用户最初原话，保留原始语境 |
| `project_purpose` | string | ✅ | 整体要解决什么 |
| `primary_audience` | string | ✅ | 主要受众 |
| `secondary_audience` | array[string] | ○ | |
| `single_page_verdict` | string | ✅ | `yes` / `no` / `conditional` |
| `verdict_reason` | string | ✅ | 命中哪条判据，如 `"A1 任务性质冲突：浏览 vs 编辑"` |
| `split_logic` | string | ○ | `task_nature` / `role_permission` / `independent_url` / `density` / `state_restore` / `performance` / `flow_steps` |
| `pages` | array[object] | ○ | 见下 |
| `created_at` | string | ✅ | ISO 8601 |
| `updated_at` | string | ✅ | |

### pages 数组每项

```json
{
  "id": "P01",
  "name": "信息流",
  "purpose": "浏览和发现内容",
  "functions": ["卡片列表", "分类筛选", "加载更多"],
  "priority": "P0",
  "info_status": "complete",
  "json_file": "page_01_feed.json"
}
```

`info_status`：`complete` / `partial` / `not_started`

---

## 二、page_XX.json

### 元信息

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `schema_version` | string | ✅ | `"0.2"` |
| `page_id` | string | ✅ | `"P01"` |
| `page_name` | string | ✅ | `"信息流"` |
| `status` | string | ✅ | `draft` / `partial` / `frozen` |
| `source_description` | string | ✅ | 用户关于这页的原话 |

### 目的与受众

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `page_purpose` | string | ✅ | 一句话 |
| `primary_functions` | array[string] | ✅ | 1-3 个 |
| `secondary_functions` | array[string] | ○ | |
| `primary_audience` | string | ✅ | |
| `secondary_audience` | array[string] | ○ | |
| `audience_background` | string | ○ | `developer` / `professional` / `general` |
| `usage_scenario` | string | ✅ | 何时打开、从哪来、到哪去 |
| `primary_goal` | string | ✅ | 用户用完达成什么 |
| `secondary_goals` | array[string] | ○ | |

### 内容

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `primary_elements` | array[string] | ✅ | 必须出现的信息 |
| `secondary_elements` | array[string] | ○ | |
| `data_source` | string | ✅ | `real` / `mock` / `api` / `mixed` |
| `data_volume` | string | ○ | `几条` / `几百` / `几万` |

### 视觉与布局

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `task_type` | string | ✅ | `data` / `content` / `flow` / `state` / `portal`，对应 SKILL.md 4.0 第 1 条 |
| `visual_reference` | string | ✅ | 样板编号（`S01`）或 URL |
| `visual_extracted` | string | ○ | 从参考页面拆出的前六条，见 4.0「参考页面拆解」 |
| `visual_tone` | array[string] | ○ | 冷/暖、密/疏、严肃/活泼 |
| `color_mode` | string | ✅ | `light`（默认）/ `dark` / `dual`。**决定 4.4 主题验收跑几遍** |
| `font_tone` | string | ○ | `sans`（默认）/ `serif` / `mono-mixed`，见 4.0 第 6 条 |
| `interaction_policy` | string | ○ | `real` / `partial`（默认）/ `pseudo`，见 4.0 第 7 条 |
| `layout_width_strategy` | string | ✅ | `fixed` / `fluid` / `adaptive` / `responsive` |
| `layout_skeleton` | string | ✅ | 主骨架 + 可选局部变体，如 `"三栏 + 卡片"` |
| `responsive_required` | string | ✅ | `yes` / `no` |
| `breakpoints` | array[integer] | ○ | 如 `[768, 1024, 1440]` |
| `density` | string | ○ | `compact` / `standard` / `comfortable` |

### 功能与交互

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `interactions` | array[string] | ✅ | 真实可用的交互；纯展示填空数组 |
| `pseudo_interactions` | array[object] | ✅ | 见下 |
| `pseudo_message` | string | ○ | 伪交互提示文案，默认 `功能待实现` |
| `non_interactions` | array[string] | ✅ | 明确做不到什么 |
| `required_states` | array[string] | ○ | `empty` / `loading` / `error` / `disabled` / `no_permission` |

### 环境与边界

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `runtime_env` | string | ✅ | `浏览器` / `桌面窗口` / `iframe` |
| `viewport` | string | ○ | 如 `1440x900` |
| `out_of_scope` | array[string] | ✅ | 不做什么 |
| `assumptions` | array[object] | ✅ | 见下，没有就空数组 |
| `open_questions` | array[string] | ○ | 冻结时必须清空或标注"接受不确定性" |

### 问询过程

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `rounds_used` | integer | ○ | |
| `buckets` | array[object] | ○ | `{type, item, note}`，type ∈ relevant/weak/irrelevant/contradicting |

---

## 三、嵌套结构定义

### pseudo_interactions

```json
{
  "trigger": "点击「开始加载」按钮",
  "expected_result": "进度条推进到 100%，日志追加若干行",
  "note": "真实加载逻辑不在本次范围，用定时器模拟"
}
```

### assumptions

```json
{
  "item": "日志保留最近 500 行",
  "reason": "再多浏览器会卡",
  "risk_if_wrong": "查历史问题时不够用"
}
```

### buckets

```json
{
  "type": "contradicting",
  "item": "用户先说不要分页，后说数据有几万条",
  "note": "需裁决：分页还是虚拟滚动"
}
```

---

## 四、完整示例

### project.json

```json
{
  "schema_version": "0.2",
  "project_name": "模型加载面板",
  "source_description": "我想做个页面看看模型加载的进度，能选模型、看日志就行",
  "project_purpose": "本地跑推理前，切换并加载模型",
  "primary_audience": "自己",
  "secondary_audience": [],
  "single_page_verdict": "yes",
  "verdict_reason": "所有信息围绕单次加载任务，共享同一数据上下文，日志可用滚动承载",
  "split_logic": "",
  "pages": [
    {
      "id": "P01",
      "name": "加载面板",
      "purpose": "选模型并观察加载进度",
      "functions": ["选择模型文件", "开始/取消加载", "查看日志"],
      "priority": "P0",
      "info_status": "complete",
      "json_file": "page_01_loader.json"
    }
  ],
  "created_at": "2026-11-24T09:00:00Z",
  "updated_at": "2026-11-24T09:20:00Z"
}
```

### page_01_loader.json

```json
{
  "schema_version": "0.2",
  "page_id": "P01",
  "page_name": "加载面板",
  "status": "draft",
  "source_description": "能选模型、看日志就行",

  "page_purpose": "加载本地模型并观察进度",
  "primary_functions": ["选择模型文件", "开始加载", "查看进度与日志"],
  "secondary_functions": ["取消加载"],
  "primary_audience": "自己",
  "secondary_audience": [],
  "audience_background": "developer",
  "usage_scenario": "本地跑推理前，发现模型不对，打开这页换模型，加载完关掉",
  "primary_goal": "知道加载到哪一步、有没有报错",
  "secondary_goals": ["知道当前用的是哪个模型"],

  "primary_elements": ["模型名称", "参数量", "量化格式", "加载进度", "日志"],
  "secondary_elements": ["文件路径", "内存占用"],
  "data_source": "mock",
  "data_volume": "日志几百行",

  "visual_reference": "S12",
  "visual_extracted": "",
  "visual_tone": ["冷", "密", "工业"],
  "color_mode": "dark",
  "layout_width_strategy": "responsive",
  "layout_skeleton": "双栏 + 单栏正文",
  "responsive_required": "yes",
  "breakpoints": [768, 1024, 1440],
  "density": "compact",

  "interactions": ["选择模型文件", "开始加载", "取消加载", "日志滚动"],
  "pseudo_interactions": [
    {
      "trigger": "点击「开始加载」",
      "expected_result": "进度条推进到 100%，日志追加若干行",
      "note": "定时器模拟，真实加载不在范围"
    }
  ],
  "non_interactions": ["不能编辑模型参数", "不能训练"],
  "required_states": ["empty", "loading", "error"],

  "runtime_env": "浏览器",
  "viewport": "1440x900",
  "out_of_scope": ["模型管理列表", "推理对话", "多模型并行"],
  "assumptions": [
    {
      "item": "日志保留最近 500 行",
      "reason": "再多浏览器会卡",
      "risk_if_wrong": "查历史问题时不够用"
    }
  ],
  "open_questions": [],

  "rounds_used": 2,
  "buckets": []
}
```

---

## 五、字段扩展规则

实验阶段，后续可能加字段。规则：

1. 新增字段**不设必填**，先观察是否真的需要
2. 删除字段前先确认没有页面在用
3. 改字段名必须升 `schema_version`，并保留旧字段名兼容
4. 读文件时遇到未知字段**原样保留**，不要丢弃
5. 枚举值不够用时，先用自由文本，观察几次再收敛成枚举

## 六、命名规范

- 文件名：`page_01_<英文短名>.json`，全小写，下划线分隔
- 页面 id：`P01`、`P02`
- 样板 id：`S01`、`S02`
- 不要用中文文件名，避免路径问题
