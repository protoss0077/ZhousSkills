# page-design

单页面设计 Skill。一条链路：**问清楚 → 判七条 → 写任务书 → 画出来 → 三层验收**。

## 目录

```
.page_design/
├── SKILL.md                      入口。执行流程 4.0~4.5
├── references/                   按需加载，不预读
│   ├── inquiry-checklist.md      七组问询 + 够不够的判据
│   ├── split-criteria.md         单页/多页判定
│   ├── layout-taxonomy.md        4 种宽度策略 + 10 种骨架 + 密度
│   ├── sample-index.md           31 个已交付样板 + 风格基线 + 色值红线
│   ├── site-fidelity.md          4 个真实站点复刻的字体/配色方案
│   ├── json-schema.md            project.json / page.json 字段
│   ├── validation-rules.md       V01~V27 + § 级契约检查 + 两个放行写法
│   ├── theme-guide.md            配色令牌体系 + 主题验收（X1 / X1b）
│   ├── review-protocol.md        六层人工审查 L0~L5 + 32 类已知问题
│   └── newsites/                 四站复刻真实素材：参考截图 + 抓取令牌 + 抓取脚本
├── templates/                    空模板，新建时复制
│   ├── project.json
│   ├── page.json
│   └── page-brief.md             用户页面任务书模板（4.0 收尾必写）
├── scripts/
│   ├── validate_page.py          静态校验 V01~V27，无依赖，必跑
│   ├── verify_page.mjs           运行时校验（焦点/滚动/网络/状态/交互/截图）
│   ├── apply_theme.py            从 palette.json 生成 theme.css
│   ├── audit_theme.mjs           主题专项审计
│   ├── audit_color_guide.mjs     配色指南审计（边框/容器/文字三层）
│   ├── audit_click_target.mjs    点击目标量测，1440≥32 / 375≥44
│   ├── audit_click_target_reveal.mjs  同上，先开隐藏层再量
│   ├── audit_layout.mjs          5 档视口批量布局快照
│   ├── shot_all.mjs              单 Chrome 批量整页截图（亮/暗按 color_mode）
│   └── theme/                    令牌源数据 palette.json / pages.json / theme.js.tpl
├── tasks/
│   ├── 样板页面任务书.md          S01~S27 生产任务书
│   ├── S28-S31与汇总页任务书.md   S28~S31 四站复刻 + 汇总索引页
│   ├── 修复任务书_20261130.md     审查后返工单
│   └── 自检审查任务书_v2.md       ★ 自检 + 独立审查的标准口径
├── reviews/                      验收记录
│   └── 验收结论_v2_20261130.md    31 页验收 + 缺陷 D1 + 修复热点 + 遗留处置
├── samples/                      样板库，只读
│   ├── index.html                汇总索引页，先开这个看全貌
│   ├── overview.png              31 页全貌拼图，不开浏览器也能扫
│   ├── S01~S27                   27 个样板
│   └── _review/S28~S31           4 个真实站点复刻
└── workspace/                    实际项目产物
    └── <project-slug>/
        ├── brief.md              用户页面任务书
        ├── project.json
        ├── page_01_<name>.json
        └── page_01_<name>/       页面文件夹
            ├── index.html
            ├── css/main.css + theme.css
            ├── js/main.js + theme.js
            ├── meta.json
            └── screenshot.png
```

## 执行链路

1. **问清楚**（第 1 步）——七组问询，够不够有判据
2. **判单页/多页**（第 2 步）——多页只做 P0 那一页
3. **定七条**（4.0）——任务类型 / 密度 / 宽度策略 / 骨架 / 配色套数 / 字体气质 / 伪交互范围。用户给了参考页就按六项拆解
4. **写任务书**（4.0 收尾）——`workspace/<slug>/brief.md`，用户可读，过了目再动手
5. **写契约 + 出页面**（4.1）——JSON 契约先落，再写 HTML/CSS/JS
6. **三层验收**（4.3~4.4）——静态校验红线清零 → 运行时实测 → 主题专项按套数跑完
7. **交付**（4.5）——页面 + 契约 + 任务书 + 验收记录，四样齐全

## 产物形态

**一个页面一个文件夹**，HTML + CSS + JS + 资源齐全，全部相对路径，不引任何外网资源。整个文件夹拷走能直接打开。

和样板库同一形态——用户看到的样板什么样，拿到的产物就什么样。

## 边界

**做**：单个页面的设计需求收敛、JSON 契约记录、页面产出、三层验收。

**不做**：CLI 界面、桌面窗体、多页面导航体系、组件库工程、后端、真实数据接入。

多页面需求进来 → 判据判断 → 出拆页方案 → 只做 P0 那一页。

## 配色套数

**默认单浅色。** 三条信号：

| 用户说的 | 判成 |
|---|---|
| 「只需要一套页面」 | 单套，明示 |
| 「只做一套简单页面」「demo 而已」「复刻」「落地页」 | 单套，暗示 |
| 什么都没说 | **单浅色**（默认） |
| 「要深色模式」「亮暗都要」 | 双主题 |

套数定了不许中途改。单套页不要求主题下拉和 dark 截图。

## 伪交互

凡需要后端、路由、持久化的功能都不做真实现。

点击弹轻量提示，文案诚实：
- 样板库：`样板页面，功能未实现`
- 产出页面：`功能待实现`（可在 `page.json` 的 `pseudo_message` 覆盖）

**不许**假装成功（写"保存成功"但没保存）。**不许**用原生 `alert()`。

## 两个必须放行的写法

审查时看到别报：

1. **防白闪内联脚本的字面色值**——必须在 `<link>` 之前执行，此时 CSS 变量没生效，只能写字面值
2. **`paintSvg()` 占位映射**——SVG 属性不能用 CSS 变量，先写占位色值再用 `token()` 替换，配合 `themechange` 重绘。有监听重绘就是正确做法

## 现状

| 部分 | 状态 |
|---|---|
| SKILL.md | ✅ 437 行，4.0~4.5 完整 |
| references 九份 | ✅ |
| templates 三份 | ✅ 含 `page-brief.md` |
| 校验脚本 | ✅ 静态 V01~V27 + 运行时 8 项 + 点击目标/布局/批量截图 4 个 |
| 主题工具链 | ✅ palette.json 5 风格 × 亮暗两套 |
| 样板库 | ✅ 31 页 + 汇总索引页，静态红线全 0，点击目标达标（v2 修复后复验） |
| 验收记录 | ✅ `reviews/验收结论_v2_20261130.md` |
| 自检审查口径 | ✅ `tasks/自检审查任务书_v2.md` |
| 端到端试跑 | ⬜ 待真实需求验证 |
| 已知待办 | ⬜ S30 About 区视觉细节（卡片边框 vs 无边框条目）、O1~O3 挂账 |
