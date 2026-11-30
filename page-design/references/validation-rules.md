# 校验规则

出页面后必须跑一遍。两级：**红线**不过必须改；**建议**可豁免但要说明理由。

三层执行，缺一层不算测过：

| 层 | 工具 | 查什么 | 跑不了怎么办 |
|---|---|---|---|
| **静态** | `scripts/validate_page.py <页面目录>` | 源码层能看出来的：对比度声明、令牌、结构、命名、meta.json | 一定能跑，无依赖 |
| **运行时** | `scripts/verify_page.mjs <页面目录>` | 真浏览器里才有的：焦点、滚动、网络、状态可达、交互生效、截图 | 需要 Chrome + CDP，沙箱起不来就本地跑 |
| **目视** | 人眼 | V08 点击区域、V09 栅格、V12 反馈层级、整体气质 | 不可省，静态和运行时都查不出"难看" |

---

## A. 无障碍

### V01 正文对比度 ≥ 4.5:1 【红线】
- 范围：所有正文级文字（≤18px 常规 / ≤14px 粗体）与其背景
- 静态：复算 `meta.json` 里声明的 `wcag.body_contrast`，声明与实际不符即红线
- 运行时：取渲染后的 `color` 与 `background-color` 实测，逐元素比对
- 常见坑：浅灰字 `#999` 配白底 = 2.85:1，不合格

### V02 大文本对比度 ≥ 3:1 【红线】
- 范围：≥24px 常规 / ≥18.66px 粗体
- 查法同 V01
- 暗色主题必须单独跑一遍，不能只验亮色

### V03 焦点可见 【红线】
- 范围：所有可聚焦元素（`a`、`button`、`input`、`select`、`textarea`、`[tabindex]`）
- 静态：查 `outline: none` 且无替代
- 运行时：真按 Tab 走一遍，每个元素都要有肉眼可辨的焦点环
- 禁止：`outline: none` 裸抹

### V04 图片有替代文本 【红线】
- 内容图：`alt` 描述内容
- 装饰图：`alt=""`
- 图标按钮：有 `aria-label` 或可见文字
- 运行时额外查：图片实际加载成功，破图也算不合格

### V05 不只靠颜色传达 【红线】
- 错误态：颜色 + 文字或图标
- 必填：颜色 + `*` 或"必填"字样
- 选中：颜色 + 勾选/边框/加粗任一

---

## B. 布局与尺寸

### V06 间距为 4/8 倍数 【建议】
- 允许 4 的倍数用于行内小间距（图标与文字间）
- 查法：抽查 margin / padding / gap
- 豁免：图标自身尺寸、1px 边框
- **注意**：2px / 6px 的行内微调在 20 个样板里反复被报建议项，说明规则偏严。行内垂直对齐必须 2px 时不改，写进豁免即可

### V07 1440×900 无横向滚动 【红线】
- 运行时：视口 1440×900，`document.documentElement.scrollWidth <= clientWidth`
- 同时顺带查 1200 / 1024 / 768 / 640 是否破版
- 额外：320px 小屏不得横向溢出
- 固定宽度策略（`fixed`）的页面，各断点宽度应保持一致，宽度随窗口变才算破策略
- 常见坑：固定宽度容器 + 侧边栏撑破

### V08 点击区域够大 【建议】
- 桌面密集界面：≥ 32×32
- 触屏 / 移动：≥ 44×44
- 查法：人工抽查按钮、图标按钮、表格行操作
- **这是跨页最高频的 P3**，样板里 S21~S28、S30 都栽在这。图标按钮加 padding，别只靠字形撑

### V09 栅格对齐 【建议】
- 主内容区落在 12 列栅格上
- 例外：全宽 Hero、全宽表格

---

## C. 状态与反馈

### V10 交互元素状态完整 【红线】
- 表单控件至少具备：default / hover / focus / disabled / error
- 按钮至少具备：default / hover / active / disabled
- 查法：逐个 `:hover` `:focus` `:disabled` 检查样式是否定义

### V11 有 loading 与 empty 【红线】
- 列表/表格/图表类页面必须有空状态，异步数据必须有加载状态
- 运行时查：初始有 ≥6 条数据、骨架屏可见、空状态可达
- 纯静态展示页可豁免

### V12 反馈层级不乱用 【建议】
五级从轻到重：
1. 内联提示（字段下方文字）
2. Toast（3s 自动消失）
3. Notification（需手动关）
4. 确认对话框（阻断，需决策）
5. 全屏遮罩（长任务）

常见错误：用 modal 提示"保存成功"（该用 toast）；用 toast 提示"确定删除吗"（该用 modal）

---

## D. 结构与交付

### V13 标题层级连续 【建议】
- `h1` 只有一个
- 不跳级（h2 下不直接 h4）

### V14 无外部网络依赖 【红线】
- 无 `<script src="http...">`、`<link href="http...">`、`@import url(http...)`、`url(http...)`
- 字体用系统字体栈，不用 webfont CDN
- 图标用内联 SVG 或本地 `assets/icons/*.svg`
- 运行时查：抓 Network 层，有外发请求即红线
- 判断标准：断网状态下双击 `index.html`，页面完整呈现

### V15 无占位废话 【红线】
- 禁止 `lorem ipsum` / `TODO` / `待补充` / `xxx` / `示例文本`
- 假数据要像真的：真实中文姓名、合理数字、有意义的标题

### V16 基础语义 【建议】
- `<html lang="zh-CN">`
- 有 `<meta name="viewport">`
- 有 `<title>`

### V17 资源完整 【红线】
- HTML 里所有相对路径的 `src` / `href` 指向的文件真实存在
- 运行时查：实际加载失败请求数为 0
- 判断标准：整个文件夹拷到别处，双击能完整打开

---

## E. 交付物完整性（V18~V23）

### V18 截图是 1440 宽整页 【红线】
- 宽度必须 1440，文件 >20KB（否则疑似白图）
- **高度必须覆盖页面 `scrollHeight`，不是视口高度**
- **正好 1440×900 = 只截了首屏，判红线**。S01~S27 的整页截图高度在 961~4583，没有一页正好 900
- 运行时查：截图高度与 `document.documentElement.scrollHeight` 比对
- 双主题页还要 `screenshot-dark.png`
- 截图必须在字体渲染完成后拍，否则是白图

### V19 底部说明条 【红线】
- 页面底部有说明条，含「演示用假数据」
- 若页面省略了参考站的某些内容，说明条要含「除……外」句式
- 「除……外」列出的每一项，必须在 `meta.json` 的 `interactions` 里有对应记录

### V20 伪交互清单一致 【红线】
- `meta.json` 的 `interactions` 与 `pseudo_interactions` 两个清单都存在且非空
- 两个清单无重叠
- HTML 里每个 `data-pseudo` 都能在 `pseudo_interactions` 里找到
- 运行时查：点伪交互入口是否弹「样板页面，功能未实现」，Esc 是否可关

### V21 锚点导航 【红线】
- 每个锚点目标存在
- 锚点指向带标题的区块
- 有 scrollspy 实现（滚动时高亮当前区块）

### V23 meta.json 无 BOM 【红线】
- 文件带 UTF-8 BOM 会让 `json.load(encoding='utf-8')` 抛异常
- 用 `encoding='utf-8-sig'` 写，或存无 BOM

---

## F. 多页一致性与主题（V25~V27）

### V25 公司/组织名称统一 【红线】
- 同一套样板里所有页面出现的公司名必须一致（本项目为 `Zhous`）
- 混入真实公司名（如 "Acme"、"某某科技"）即红线

### V26 吸顶高度变化时锚点净空动态 【红线】
- 锚点区块的 `scroll-margin-top` 不许写死像素
- 必须用 `--sticky-offset` / `calc()` 动态计算，因为吸顶栏高度会随断点变
- 无锚点导航或无吸顶栏的页面判「不适用」

### V27 主题热切换完整性 【红线】
三项分开判：

1. **三件套**：首帧脚本（`dataset.themeChoice`）+ `css/theme.css` + `js/theme.js` + 主题下拉（`data-theme-select`、`id="theme-menu"`、`role="menuitemradio"`、≥3 个 `data-theme-value`、含 `auto`、`data-theme-current`、文案「当前主题：」）
2. **双主题截图**：`screenshot-dark.png` 存在且 >20KB，`meta.themes` 同时含 `light` 和 `dark`
3. **颜色令牌化**：`css/theme.css` 之外不许有裸色值

**单套配色豁免**：`meta.color_mode` 为 `light` 或 `dark` 时，第 1、2 项跳过（不需要主题下拉，也不需要 dark 截图），**第 3 项仍然检查**。脚本已按此实现。

---

## G. 契约一致性（§ 级检查）

这些不在 V 编号里，但同样判红线：

| 项 | 查什么 |
|---|---|
| §2 风格/骨架/宽度符合任务书 | `meta.json` 的 `style_source` / `layout_skeleton` / `layout_width_strategy` 与七条判定一致 |
| §6 不假装成功 | 伪交互必须明说"未实现"，不许假装成功 |
| §7.4 宽度策略合法 | 取值必须是 `fixed` / `fluid` / `adaptive` / `responsive` |
| §8 meta.json 可解析 | JSON 合法、无 BOM |
| §8 字段齐全 | 20 个必填字段全在（见模板） |
| §8 palette 与实际用色一致 | 声明的主色/表面色/文字色在 CSS 里真被用到 |
| §8 files 与实际一致 | 声明有 8 个文件，实际就 8 个，不多不少 |
| §8 wcag 字段齐全 | `body_contrast` 等数值字段齐备且可复算 |
| 命名 | 样板文件夹 `S{两位编号}_{英文短名}`，无版本后缀（`_v2` / `-final`） |
| 交付无杂物 | 无 `.DS_Store`、`__pycache__`、临时文件、备份文件 |

---

## 两个必须放行的写法（不要当违规报）

### 1. 防白闪内联脚本的字面色值
```html
<script>document.documentElement.style.backgroundColor = theme === 'dark' ? '#141414' : '#f0f2f5';</script>
```
这段必须在 `<link rel="stylesheet">` 之前执行，此时 CSS 变量还没生效，**只能写字面值**。它出现在 `index.html` 里，不在 `css/*.css` 里，本来就不该被 V27 令牌化检查扫到。审查时看到别报。

### 2. `paintSvg()` 占位映射
SVG 属性不能用 CSS 变量，所以先写占位色值生成 SVG 字符串，再用 `token()` 映射表整体替换：
```js
const svg = `<path fill="#placeholder-accent" .../>`;
svg.replace(/#placeholder-(\w+)/g, (_, k) => token(k));
document.addEventListener('themechange', () => { renderTrend(); renderGauges(); });
```
`js/main.js` 里有几十处 `#hex` 是正常的 —— 关键是**有没有 `themechange` 监听重绘**。有，就是正确做法；没有，才是真硬编码。

---

## 执行方式

```bash
# 静态（无依赖，一定能跑）
python3 scripts/validate_page.py samples/S01_antd-table/
python3 scripts/validate_page.py samples/S01_antd-table/ --json

# 运行时（需要 Chrome，跑完必须关）
node scripts/verify_page.mjs samples/S01_antd-table/
node scripts/verify_page.mjs samples/S01_antd-table/ --screenshot
node scripts/verify_page.mjs samples/S01_antd-table/ --json
```

输出格式：
```
[红线] V01 对比度不足：.hint（#999999 on 继承背景 = 2.85:1，需 4.5）
[红线] V18 不是 900 视口裁切：高度 900px，正好 900px 需人工确认是否整页
[建议] V06 间距非 4/8 倍数：.card padding:13px
通过 41 / 43，红线问题 2 条
```

有红线不通过 → 不许交付，改完重跑。

**浏览器纪律**：同时最多 5 个标签页；测完不管成功失败一律关会话杀进程；收尾 `ps aux | grep -i chrome` 确认无残留。留着不关，下一轮起不来。

## 豁免记录

建议级豁免写进 `page_XX.json` 的 `assumptions`：

```json
{
  "item": "V06 间距 13px 未取 8 倍数",
  "reason": "对齐表格行高 36px 需要",
  "risk_if_wrong": "无，视觉上看不出"
}
```
