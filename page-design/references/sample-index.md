# 样板索引

> 样板库在 `.page_design/samples/`。**只读**，不要修改。
> **31 个样板 + 1 个汇总索引页全部已交付**，静态校验红线全 0。

## 一、怎么用

**问用户时**：只甩 3-5 个候选，不要甩全表。按任务类型筛：

| 用户要做 | 先给这几个 |
|---|---|
| 后台表格/列表 | S01 S02 |
| 数据看板 | S11 S12 |
| 内容阅读 | S08 S09 |
| 表单录入 | S03 S04 |
| 登录/注册 | S07 |
| 政务/公共服务 | S26 S27 |
| 落地页/产品介绍 | S14 |
| 文档站 | S09 |

**出页面时**：读对应样板的 `meta.json`，取配色/字体/密度/间距，不要照抄布局细节。

---

## 二、任务 × 风格矩阵

### 数据类

| 编号 | 任务 | 风格 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S01 | 数据列表/表格（筛选+工具条+分页） | Ant Design | 双栏 + 表格 | responsive | 已交付 |
| S02 | 数据列表/表格（卡片视图切换） | Arco Design | 双栏 + 卡片 | responsive | 已交付 |
| S03 | 数据详情（字段+关联+操作） | Ant Design | 双栏 + 单栏正文 | responsive | 已交付 |
| S04 | 数据详情（阅读型，图文混排） | Apple HIG | 双栏 + 单栏正文 | fluid | 已交付 |
| S05 | 数据录入/表单（分组+校验） | Ant Design | 单栏（窄版心） | responsive | 已交付 |
| S06 | 数据录入/表单（桌面感，键盘优先） | Apple HIG | 双栏 + 单栏 | fixed | 已交付 |
| S11 | 监控仪表板（KPI+图表+日志） | Material 3 | 仪表板 | responsive | 已交付 |
| S12 | 监控仪表板（深色，高密度） | Ant Design 暗色 | 仪表板 | responsive | 已交付 |
| S13 | 单条记录编辑器（分栏+实时预览） | Apple HIG | 三栏 | fixed | 已交付 |
| S15 | 方案对比/定价表 | Arco Design | 卡片（三列对比） | responsive | 已交付 |

### 内容类

| 编号 | 任务 | 风格 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S08 | 内容阅读（长文，带目录） | Apple HIG | 三栏 + 单栏正文 | fluid | 已交付 |
| S09 | 文档站（侧导航+正文+右目录） | Ant Design | 三栏 | responsive | 已交付 |
| S10 | 内容索引/信息流（卡片流） | Material 3 | 卡片 | responsive | 已交付 |
| S14 | 落地页/产品介绍 | Material 3 | 通栏 Hero + 卡片 | responsive | 已交付 |
| S16 | 新闻门户首页（头条+次条+榜单） | 政务/门户 | 杂志编辑 | fluid | 已交付 |
| S17 | 搜索结果页（筛选+结果+空状态） | Arco Design | 双栏 + 列表 | responsive | 已交付 |

### 流程类

| 编号 | 任务 | 风格 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S07 | 登录/注册（单卡居中） | Material 3 | 单栏（居中卡片） | fixed | 已交付 |
| S18 | 登录/注册（政务风格，高对比） | 政务 + WCAG AA | 双等分 | fixed | 已交付 |
| S19 | 多步向导（步骤条+表单） | Ant Design | 单栏 + 步骤条 | responsive | 已交付 |
| S20 | 多步向导（政务审批流程） | 政务 + WCAG AA | 双栏 + 步骤条 | fixed | 已交付 |
| S21 | 设置/配置页（分组+侧导航） | Apple HIG | 双栏 | fixed | 已交付 |
| S22 | 通知/消息中心 | Arco Design | 双栏 + 列表 | responsive | 已交付 |

### 状态与边界

| 编号 | 任务 | 风格 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S23 | 空状态（首次使用/无数据/无权限） | Material 3 | 单栏（居中） | responsive | 已交付 |
| S24 | 错误页（404/500/网络失败） | Arco Design | 单栏（居中） | responsive | 已交付 |
| S25 | 加载骨架屏（列表/卡片/详情三套） | Ant Design | 对应骨架 | responsive | 已交付 |

### 政务专项（WCAG AA 强化）

| 编号 | 任务 | 风格 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S26 | 公共服务门户（办事入口枢纽） | 政务 + WCAG AA | 便当盒 + 卡片 | fixed | 已交付 |
| S27 | 办事表单（长表单分段） | 政务 + WCAG AA | 单栏 + 锚点导航 | fixed | 已交付 |

### 真实站点复刻（单浅色）

| 编号 | 任务 | 参考站 | 骨架 | 宽度策略 | 状态 |
|---|---|---|---|---|---|
| S28 | 官网首页（复刻） | python.org | 通栏 Hero + 卡片 | responsive | 已交付 |
| S29 | 文档站（复刻） | docs.python.org/zh-cn | 双栏 + 单栏正文 | responsive | 已交付 |
| S30 | 官网首页（复刻） | git-scm.com | 通栏 Hero + 卡片 | responsive | 已交付 |
| S31 | 长文阅读（复刻） | git-scm.com/book/zh/v2 | 三栏 + 单栏正文 | responsive | 已交付 |
| — | 汇总索引页 `samples/index.html` | — | 卡片网格 | responsive | 已交付 |

复刻页的字体/配色单独成方案，见 `references/site-fidelity.md`。

---

## 三、每个样板的结构

**一个样板一个文件夹，自带全部资源。**

```
samples/S01_antd-table/
├── index.html          # 主页面，相对路径引资源
├── css/
│   └── main.css        # 独立样式文件，不内联
├── js/
│   └── main.js         # 有交互则有
├── assets/
│   └── icons/          # 图标、图片，用到则有
├── meta.json           # 风格 token 与适用性
└── screenshot.png      # 1440×900
```

硬要求：
- 文件夹命名 `S{两位编号}_{英文短名}`，全小写、短横线分隔
- 所有文件全小写、英文、无空格
- 引用一律相对路径，不许绝对路径、不许外链
- 整个文件夹拷走，双击 `index.html` 要能完整打开
- 不许放 README、笔记、临时文件、`_v2`/`_new`/`_bak` 后缀

## 四、meta.json 规范

```json
{
  "id": "S01",
  "name": "antd-table",
  "task": "数据列表/表格",
  "style_source": "Ant Design",
  "style_keywords": ["克制", "信息密集", "清晰层级"],
  "layout_width_strategy": "responsive",
  "layout_skeleton": "双栏 + 表格",
  "density": "compact",
  "color_mode": "auto",
  "palette": {
    "primary": "#1677ff",
    "bg": "#ffffff",
    "surface": "#fafafa",
    "text": "#1f1f1f",
    "text_secondary": "#595959",
    "border": "#f0f0f0"
  },
  "typography": {
    "font_family": "-apple-system, 'Segoe UI', 'PingFang SC', sans-serif",
    "base_size": "14px",
    "line_height": "1.57",
    "scale": ["24px", "20px", "16px", "14px", "12px"]
  },
  "spacing_base": 8,
  "radius": "6px",
  "breakpoints": [768, 1024, 1440],
  "best_for": ["后台列表", "多条件筛选", "批量操作"],
  "not_for": ["移动端优先", "营销页", "创意展示"],
  "interactions": ["关键词搜索", "三级下拉筛选", "按时间排序", "单行勾选与整页全选", "翻页"],
  "pseudo_interactions": [
    { "trigger": "点击「新增用户」", "expected_result": "打开新建表单", "note": "样板未实现，弹提示" }
  ],
  "files": {
    "html": ["index.html"],
    "css": ["css/main.css"],
    "js": ["js/main.js"],
    "assets": []
  },
  "wcag": {
    "body_contrast": "16.48:1",
    "large_text_contrast": "6.16:1",
    "focus_visible": true,
    "keyboard_reachable": true,
    "note": "正文 #1f1f1f 白底 16.48:1；最低为占位符 #6b7280 的 4.83:1。禁用态控件按 WCAG 1.4.3 属非活动组件，不计入正文对比度要求。"
  }
}
```

**两个容易漏的字段**：

- `interactions`：真实可用的交互清单。和 `pseudo_interactions` 互为补集——页面上每个按钮必须落进其中一个，不许有"点了没反应"的第三个去处。
- `wcag.note`：把对比度实测值写清，并说明哪些是豁免项（如禁用态）。验收时人工核对这一句，比重新算一遍快。

## 五、风格基线

| 风格 | 视觉特征 | 密度 | 圆角 | 字体 |
|---|---|---|---|---|
| Ant Design | 蓝主色、克制、信息密集、边框清晰 | compact | 6px | 系统字体 |
| Arco Design | 更少装饰、留白更多、色彩更收敛 | standard | 4px | 系统字体 |
| Material 3 | 大圆角、色彩角色、层级阴影、动效明显 | comfortable | 12-28px | Roboto/系统 |
| Apple HIG | 高留白、细边框、毛玻璃、精确对齐 | comfortable | 6-10px | SF/系统 |
| 政务 + WCAG AA | 高对比、大字号、无渐变、无装饰、蓝红配色 | standard | 2-4px | 系统字体，正文 ≥16px |

### 色值红线（重要）

各家的官方主色**照抄会不达标**，必须用深一档的色值做文字和按钮：

| 风格 | 官方主色 | 白底对比度 | 能不能用 | 改用 |
|---|---|---|---|---|
| Ant Design | `#1677ff` | 4.10:1 | ❌ 文字和按钮都不达标 | `#0958d9`（6.16:1） |
| Arco Design | `#165dff` | 5.19:1 | ✅ 可用 | — |
| Material 3 | `#6750a4` | 6.44:1 | ✅ 可用 | — |
| Apple HIG | `#0071e3` | 4.70:1 | ✅ 勉强可用 | 想要更稳用 `#0058c7`（6.52:1） |
| 政务 + WCAG AA | — | — | — | `#0b4f9e`（8.00:1） |

次要文字色：

| 官方值 | 对比度 | 判定 | 改用 |
|---|---|---|---|
| `#8c8c8c`（Ant 次要文字） | 3.36:1 | ❌ | `#595959`（7.00:1） |
| `#999999` | 2.85:1 | ❌ | `#595959` |
| `#6b7280`（Tailwind gray-500） | 4.83:1 | ✅ | — |

**规则**：主色可以作为**大色块背景**（面积大、视觉重）使用，但凡是承载文字的地方——按钮文字、链接、标签文字——必须换成达标的深色。


## 六、样板生产的质量红线

1. 每个样板必须模拟一个**真实任务**，不是组件陈列
2. 一个样板一个文件夹，HTML + css/ + js/ + assets/ 资源齐全，全部相对路径
3. 不引任何外网资源（CDN / 框架 / 外部字体 / 图标库 / 图片外链），断网可开
4. 正文对比度 ≥ 4.5:1
5. 焦点可见，Tab 可走完主流程
6. 有内容，不用 lorem ipsum；用中文真实感的假数据
7. 未实现的功能走伪交互，点击弹"样板页面，功能未实现"，不许假装成功
8. 1440×900 截图无横向滚动条
9. `meta.json` 字段齐全，`best_for` / `not_for` 必须写实
