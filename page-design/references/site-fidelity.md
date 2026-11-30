# 真实站点复刻：字体与配色方案

> 对应样板：**S28 ~ S31**（新增风格族「Site Fidelity」）
> 数据来源：2026-11-30 直接抓取各站线上 CSS 与页面 DOM，非凭印象
> 上游文档：`theme-guide.md`（通用双主题体系）、`sample-index.md`（样板清单）

---

## 0. 这份文档是什么

现有 8 个风格族（Ant Design / Arco / Apple HIG / Material 3 / 政务 / 门户 / 极简 / 密集）都是**抽象风格**，取气质、不取具体值。

S28~S31 不一样：它们**复刻真实站点**，字体和配色必须落到原站的具体值上，所以单独成一套方案，不并入那 8 族。

### 0.1 三条铁律

1. **先抓再写**。要复刻一个站点，先 curl 它的 HTML 和 CSS，把真实色值抓下来。不许凭印象写"大概是个蓝色"。
2. **WCAG 凌驾于保真**。原站不合规的颜色必须改，改了要记录在「偏离原站」表里。样板是给人用的，不是截图。
3. **字体只写栈，不引外链**。原站用商业字体（Source Sans Pro、Adelle），我们只能写字体栈 + 系统降级。断网必须能开。

### 0.2 怎么用

| 场景 | 读哪节 |
|---|---|
| 要做 python.org 那种官网首页 | 第 1 节，直接抄令牌 |
| 要做文档站 | 第 2 节 |
| 要做 git-scm 那种暖色衬线站 | 第 3 节 |
| 要做长文档阅读页 | 第 4 节 |
| 要复刻一个没收录的新站 | 第 7 节流程 |
| 判断复刻页哪些验收项可豁免 | 第 6 节 |

---

## 1. S28 · python.org 首页

**样板目录**：`samples/_review/S28_python-org-home/`
**来源**：https://www.python.org/ ｜ 抓取 `static/stylesheets/style.*.css`（349 KB）

### 1.1 字体方案

| 用途 | 原站 | 我们的栈 |
|---|---|---|
| 正文 | SourceSansProRegular | `'Source Sans 3', 'Source Sans Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif` |
| 标题 | SourceSansProBold | 同上，`font-weight: 700` |
| 特型标题 | Flux-Bold（自制字体） | 不用，标题统一走 Source Sans 栈 |

基准：`16px / 1.6`。原站正文 16px、行高偏紧，中文要放宽到 1.6。

### 1.2 配色令牌

```css
:root {
  /* 品牌 */
  --py-blue:        #3776ab;   /* 白底 4.84:1，可作正文链接 */
  --py-blue-dark:   #2b5b84;   /* 白底 7.16:1，灰底 6.50:1 */
  --py-yellow:      #ffd343;   /* 配 #222 是 11.10:1 */
  --py-yellow-soft: #ffeba9;   /* 配 #222 是 13.42:1 */
  --py-green:       #82b043;   /* 只做装饰，不做文字 */

  /* 文字：原站 body 是 #444，标题才是 #222，别搞反 */
  --color-text:        #222222;  /* 15.91:1 —— 标题、强调 */
  --color-text-body:   #444444;  /*  9.74:1 —— 正文（原站实测 body 色） */
  --color-text-2:      #666666;  /*  5.74:1 —— 次要说明 */
  --color-text-muted:  #999999;  /*  2.85:1 —— 禁止用于文字，只能画图标/边框 */

  /* 表面 */
  --color-bg:        #ffffff;
  --color-surface:   #f9f9f9;   /* 区块交替底 */
  --color-surface-2: #f2f4f6;   /* 卡片/侧栏 */

  /* 边框 */
  --color-divider:   #e6e8ea;   /* L1，对白 1.18 */
  --color-border:    #d9d9d9;   /* L2，对白 1.41 */
  --color-border-ctl:#8a8a8a;   /* L3，对白 3.45 */

  /* 链接 */
  --color-link:       #3776ab;   /* 白底 4.84 */
  --color-link-hover: #2b5b84;

  /* 代码块：实测原站 slideshow 的 pre 底色 #1e2933 */
  --code-bg:      #1e2933;   /* 深墨蓝，不是纯黑 */
  --code-text:    #e6e8ea;   /* 12.04:1 */
  --code-keyword: #ffd343;   /* 10.32:1 */
  --code-accent:  #75a8d3;   /*  5.84:1 —— 字符串/函数名 */
}
```

### 1.3 偏离原站的地方

| 原站做法 | 实测对比度 | 改成 | 原因 |
|---|---|---|---|
| 黄底上用蓝字 `#3776ab on #ffd343` | **3.37** ✗ | 黄底一律用 `#222`（11.10）或 `#2b5b84`（5.00） | 原站黄底蓝字不达标 |
| 灰底 `#f2f4f6` 上用 `#3776ab` 链接 | **4.39** ✗ | 灰底链接换 `#2b5b84`（6.50） | 差 0.11 不达标 |
| 次要说明文字用 `#999999` | **2.85** ✗ | 文字层降到 `#666`（5.74）；`#999` 只留给图标和占位 | 原站灰字不达标 |
| 正文行高偏紧 | — | 1.6 | 中文需要更松 |

### 1.4 骨架与关键尺寸

```
顶部条     32px   深蓝 #2b5b84，右侧 "Donate"
主导航     56px   白底，7 项 + 搜索框
Hero       —      深蓝 #2b5b84 底，**5 张代码轮播**（不是静态标题区）
                  每张 = 左 pre 代码块（#1e2933 底）+ 右标题/说明/按钮
                  5 张标题：Functions Defined / All the Flow You Expect /
                  Compound Data Types / Intuitive Interpretation / Quick & Easy to Learn
                  底部 dots + 前后箭头 + 暂停
快捷入口   4 张    Get Started / Download / Docs / Jobs
双栏区     1:1    Latest News（5 条）｜ Upcoming Events（5 条）
Use Python 3 列   Web Dev / GUI / AI&ML / Scientific / Software / SysAdmin
PSF 区块   —      浅黄底 #ffeba9
页脚       4 列   深色 #2b5b84
```

容器最大宽 **1200px**，页面留白 24px。

---

## 2. S29 · docs.python.org 文档首页

**样板目录**：`samples/_review/S29_python-docs-home/`
**来源**：https://docs.python.org/zh-cn/3.15/ ｜ Sphinx `classic.css` + `pydoctheme.css`

### 2.1 字体方案

原站用纯系统 sans 栈，没有自定义字体 —— 这点反而好，直接照抄：

```css
--font: -apple-system, BlinkMacSystemFont, "Avenir Next", Avenir, "Segoe UI",
        "Helvetica Neue", Helvetica, Cantarell, Ubuntu, Roboto, "Noto Sans",
        "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
--font-mono: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
```

基准 `16px`，正文 `line-height: 1.65`（原站 130%，中文要放宽），`text-align: justify`（原站就是这样，保留）。

标题尺度（照抄原站）：`h1 200% / h2 160% / h3 140% / h4 120% / h5 110% / h6 100%`，`font-weight: normal`，`border-bottom: 1px solid #ccc`。

### 2.2 配色令牌

```css
:root {
  --color-text:      #222222;  /* 15.91:1 —— 原站 div.body 的值 */
  --color-heading:   #1a1a1a;  /* 17.40:1 */
  --color-text-2:    #444444;  /*  9.74:1 */
  --color-bg:        #ffffff;
  --color-sidebar:   #f0f0f0;
  --color-divider:   #cccccc;
  --color-note-bg:   #eeeeee;

  /* 链接：原站 #0090c0 只有 3.65，加深一档保住青色相 */
  --color-link:        #0072aa;  /* 5.27:1，原站 visited 色 */
  --color-link-hover:  #00608f;  /* 6.84:1 */
  --color-link-visited:#005f85;  /* 7.14:1 */
}
```

> 原站 `body` 是 `#000`（21:1），但真正装正文的 `div.body` 是 `#222`。复刻时按 `#222` 写就行，纯黑在中文屏上偏硬。

### 2.3 偏离原站的地方

| 原站做法 | 实测 | 改成 | 原因 |
|---|---|---|---|
| 链接 `#0090c0` | **3.65** ✗ | `#0072aa`（5.27） | 原站链接色不达标，这是 Sphinx 老主题的通病；改用原站自己的 visited 色，色相不变 |
| hover `#0095c4` | **3.44** ✗ | `#00608f`（6.84） | 同上 |
| `#eee` 底上的链接 | **3.15** ✗ | 同 `#00608f`（5.40） | 同上 |
| 正文 130% 行高 | — | 1.65 | 中文放宽 |

**保留原站特征**（这些是识别度来源，别改）：
- 链接**必须带下划线**（`text-decoration: underline 1px`，`text-underline-offset: 0.25em`）
- 标题字重 `normal`，靠字号和下边框分层，不靠加粗
- 侧栏宽 `min(25vw, 350px)`
- 正文 `text-align: justify`

### 2.4 骨架与关键尺寸

```
顶部导航   44px   左侧「主题 自动/明亮/黑暗」，右侧「下载」「各版本文档」
左侧栏     350px  导航树（版本列表 + 索引 + 模块）
正文       —      多个 contentstable 两列表（链接 + 一句说明）
页脚       40px   居中
```

正文不用卡片，用**两组列表**：左列链接、右列灰字说明。这是文档站的经典密度。

---

## 3. S30 · git-scm.com 首页

**样板目录**：`samples/_review/S30_git-scm-home/`
**来源**：https://git-scm.com/ ｜ `application.min.*.css`（79 KB）

### 3.1 字体方案

原站用 **Adelle**（商业衬线）+ Roboto Slab 兜底，这是 git-scm 最明显的识别特征 —— 衬线正文。

```css
--font: "Adelle", "Roboto Slab", "DejaVu Serif", Georgia,
        "Songti SC", "SimSun", serif;
--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
             "Microsoft YaHei", sans-serif;
```

**注意**：中文衬线在 Windows 上会掉到宋体，小字号发虚。所以正文 `15px / 1.75`（原站 14px/22px，中文必须放大），且只有正文和标题用衬线，**导航、按钮、标签、表格一律用 sans**。

原站尺寸：`h1 36px/44px`，`h2 18px/700/44px`。

### 3.2 配色令牌

```css
:root {
  /* 表面：暖米色，这是 git-scm 的底色记忆点 */
  --color-bg:        #f0efe7;
  --color-surface:   #e8e6dd;
  --color-surface-2: #ffffff;

  /* 文字：暖褐，不是纯灰 */
  --color-text:      #4e443c;  /* 米底 8.22:1 */
  --color-text-2:    #6e6a61;  /* 米底 4.67:1 —— 原站 #9a9994 只有 2.47 */
  --color-text-muted:#8a8880;  /* 米底 3.08:1 —— 只做非文字 */

  /* 橙：Git 的标志色 #f14e32 只够做装饰和大字，文字要深一档 */
  --git-red:         #f14e32;  /* 米底 3.10:1 —— 图标/装饰条/24px+ 粗体标题 */
  --git-red-strong:  #b83a20;  /* 米底 4.97 / 白字 5.73 —— 按钮底、正文级橙字 */

  /* 链接：原站是青色，不是橙色。别搞错 */
  --color-link:       #02708a;  /* 米底 4.94:1 —— 原站 #0388a6 只有 3.59 */
  --color-link-hover: #026a82;  /* 米底 5.38:1 */

  /* 边框 */
  --color-divider:   #dfddd5;  /* 1.18 */
  --color-border:    #d8d5cb;  /* 1.27 */
  --color-border-ctl:#c4c1b8;  /* 1.56 —— 控件边框 */
  --color-border-ctl-hover:#a8a49a;
}
```

**最容易搞错的一处**：git-scm 的**链接是青色 `#0388a6`**，橙色 `#f14e32` 只用于标题强调和图标。只看截图容易误以为链接是橙色。

### 3.3 偏离原站的地方

| 原站做法 | 实测 | 改成 | 原因 |
|---|---|---|---|
| 链接青 `#0388a6` | **3.59** ✗ | `#02708a`（4.94） | 原站链接色不达标，加深一档保住青色相 |
| 次要文字 `#9a9994` | **2.47** ✗ | `#6e6a61`（4.67） | 原站灰字大面积不达标 |
| 更浅的 `#bdbbb0` | **1.67** ✗ | 废弃，只留给分隔线 | 同上 |
| 橙字 `#f14e32` | **3.10** ✗ | 正文级橙字 `#b83a20`（4.97） | 3.10 只够 24px+ 粗体大字，不够正文 |
| 橙底白字 | — | 按钮底 `#b83a20`（白字 5.73） | 原站橙底配白字不达标 |
| 正文 14px/22px | — | 15px/1.75 | 中文要放大放宽 |

**保留原站特征**：
- 暖米底 `#f0efe7`，不要换成冷白
- 衬线正文（这是它跟所有现代后台最不一样的地方）
- `h2` 用橙 `#f14e32`，`44px` 行高（原站首页没有 h1/h2，入口卡标题是 `h3 18px/700` 橙色）
- 侧栏 `218px` 宽、`position: sticky`

### 3.4 骨架与关键尺寸

```
顶部导航   64px   白底 + 6 项，右侧搜索
Hero       —      左：h1 "Git" + 标语 + 两段描述；右：分支插画
6 张入口卡 3×2    About / Learn / Tools / Reference / Install / Community
Pro Git    —      左封面 + 右介绍，白底卡片
版本区块   —      最新源码版本 + 两个按钮
页脚       3 列   深米底
```

容器最大宽 **940px**（原站窄版心，不要放大到 1200）。

---

## 4. S31 · Pro Git 章节页

**样板目录**：`samples/_review/S31_git-book-chapter/`
**来源**：https://git-scm.com/book/zh/v2/ 起步-安装-Git
**令牌**：与 S30 完全共用（同一站点），只有正文排版不同

### 4.1 与 S30 的差异

| 项 | S30 首页 | S31 章节页 |
|---|---|---|
| 骨架 | Hero + 卡片 | 章节树 + 单栏正文 + 上下页 |
| 正文字号 | 15px | **16px / 1.85** |
| 正文最大宽 | 940px 容器 | **720px**（阅读舒适区） |
| 代码块 | 无 | 底 `#eeeeee`，文字 `#333333`（10.89），等宽字体 —— 实测原站值 |
| 提示块 | 无 | 「Note」块：左侧 3px 橙边 + `rgba(223,221,213,.33)` 底 |
| 章节树 | 无 | 左 `218px` sticky，当前章节加粗 |

### 4.2 代码块与提示块

```css
.code-block {
  background: #eeeeee;     /* 原站实测 */
  color: #333333;          /* 10.89:1 */
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: 1.7;
  padding: 12px 16px;
  border-radius: 3px;
  overflow-x: auto;
}

.note {
  background: rgba(223, 221, 213, .33);
  border-left: 3px solid var(--git-red-strong);
  padding: 12px 16px;
}
.note__label {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--git-red-strong);
}
```

### 4.3 骨架

```
顶部      56px   左「Chapters ▾」下拉，右「2nd Edition」
章节树    218px  6 组：About / Learn / Tools / Reference / Install / Community
正文      720px  h1 章节号 + 标题 → h2 → h3 → 段落 / 代码块 / Note / 图
底部      48px   ← prev ｜ next →
```

---

## 5. 四套方案横向对照

| | S28 python.org | S29 docs.python.org | S30 git-scm | S31 Pro Git |
|---|---|---|---|---|
| 字体类型 | 无衬线 | 无衬线（系统栈） | **衬线** | 衬线 |
| 页底 | 白 `#fff` | 白 `#fff` | **暖米 `#f0efe7`** | 暖米 |
| 主色 | 蓝 `#3776ab` | 青 `#0072aa` | 橙红 `#f14e32` / 深 `#b83a20` | 同 S30 |
| 文字色 | 冷灰 `#222` | 冷灰 `#222` | **暖褐 `#4e443c`** | 暖褐 |
| 层级载体 | 区块交替底 | 侧栏 + 分隔线 | 卡片投影极轻 | 纯留白 |
| 版心 | 1200 | 全宽 + 350 侧栏 | 940 | 720 |
| 密度 | 中 | 高 | 低（留白大） | 中 |

**一句话记住四者的区别**：
- S28 是"品牌官网"，靠蓝色和黄色块做识别
- S29 是"文档站"，靠密度和下划线链接做识别
- S30 是"开源项目官网"，靠暖米底和衬线做识别
- S31 是"书"，靠窄版心和大行距做识别

---

## 6. 复刻页的验收口径

复刻页**不跑** `theme-guide.md` 第 12 章里这几条，其余照跑：

| 条目 | 为什么不适用 | 替代要求 |
|---|---|---|
| A1 两套令牌名 diff 为空 | 复刻页是单主题（原站没有暗色） | 令牌命名仍要 `--color-*` 规范，只定义一套 |
| A3 暗色块存在 | 同上 | `meta.json` 标 `"color_mode": "light-only"` 并写理由 |
| G 组 主题机制 4 条 | 没有切换器 | 不适用 |
| E 组中"暗色 hover 提亮" | 单主题 | 按亮色规则跑 |

**必须照跑的**：B 组（表面与文本）、C 组（控件边缘）、D 组（状态色）、E 组（交互态）、F 组（原生控件），以及所属类型的个别项。

**额外一条（复刻页专属）**：
> **F1 保真度核对**：把复刻页和原站截图并排看，能一眼认出是同一个站。字体类型、页底色温、主色色相三项必须对上；布局细节允许不同。

---

## 7. 复刻一个新站点的流程

```
① 抓
   curl -sS <url> -o page.html
   grep -o 'href="[^"]*\.css[^"]*"' page.html      # 找样式表
   curl -sS <css-url> -o site.css
   grep -oE '#[0-9a-fA-F]{6}' site.css | sort | uniq -c | sort -rn | head -20
   grep -oE 'font-family:[^;}]+' site.css | sort | uniq -c | sort -rn

        ↓
② 筛
   频次最高的颜色 = 品牌主色；出现 2-3 次的 = 状态色
   字体族名 → 判断是衬线还是无衬线，写降级栈

        ↓
③ 算
   每个打算用于「文字」的颜色，都要算对背景的对比度
   ≥4.5 才能做正文，≥3.0 才能做大字和控件边框，其余只能做装饰

        ↓
④ 记
   原值 / 实测 / 改成什么 / 为什么 —— 四项写进「偏离原站」表
   没改的也要记，写明"原值 4.84，达标，保留"

        ↓
⑤ 写
   令牌进 theme.css，组件只引用令牌
   骨架按原站的真实断点，不要套现成模板
```

**四个不要**：
- 不要因为"原站就这样"就保留不达标的颜色
- 不要把原站的商业字体名直接写进 `font-family` 第一位（断网时全线降级，还不如系统字体）
- 不要放大版心（940 的站放大到 1200 就散了）
- 不要给复刻页加原站没有的装饰（圆角、阴影、渐变）
