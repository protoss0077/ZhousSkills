# 01 预检与规模画像

## 目的

用最小成本拿到三样东西：**规模**、**检索能力**、**目录性质**。
不读代码内容，只读元信息。目标耗时随规模档位自适应。

## 一、执行

```bash
python assets/precheck.py <scope或dir> [--budget auto|5|10|20|30]
```

`--budget auto`（默认）时脚本内部自适应：

```text
阶段 1（前 3 秒）：只统计文件数与扩展名分布，不算行数
         ↓ 按文件数初判档位
阶段 2：按档位给行数统计预算
        T0/T1 → 15s   T2 → 30s   T3 → 60s   T4 → 120s
        超时则 lines = -1，标 lines_degraded: true
```

**为什么自适应**：T4 的 `os.walk` 本身就要十几秒，固定 10 秒会误报「行数统计失败」，而这个失败会被 `02-tiering` 当成「规模未知」，进而错判档位。

## 二、输出结构

```json
{
  "root": "/abs/path",
  "scope": null,
  "files": 2140,
  "lines": 487000,
  "lines_degraded": false,
  "exts": { ".cs": 1420, ".ts": 380, ".cshtml": 210, ".json": 130 },
  "generated": 186,
  "test_files": 340,
  "build_roots": ["src/Api", "src/Core"],
  "git_roots": ["."],
  "top_dirs": {
    "src/Api":       { "files": 420, "label": "code" },
    "src/Core":      { "files": 610, "label": "code" },
    "src/Web/Pages": { "files": 380, "label": "page", "homogeneous": true },
    "src/Data":      { "files": 260, "label": "code" },
    "config":        { "files": 44,  "label": "config" },
    "docs":          { "files": 90,  "label": "doc" }
  },
  "ignored": { "node_modules": 1, "bin": 3, "obj": 3 },
  "capability": "A",
  "capability_tool": "rg",
  "elapsed": 4.2,
  "warnings": []
}
```

## 三、忽略规则

固定忽略（不可配置）：

```text
.git  .svn  .hg  node_modules  bower_components  vendor  third_party
bin  obj  dist  build  target  out  .next  .nuxt  coverage
.venv  venv  env  __pycache__  .pytest_cache  .mypy_cache
.idea  .vs  .vscode  .explore  .recon
```

**注意**：`vendor/` `third_party/` 不参与规模统计，但**要在 P1 里记一笔**（作为「外部依赖，不分析」的说明），因为它们的规模会影响用户对项目的理解。

## 四、检索能力探测（A/B/C）

| 能力 | 判定 | 影响 |
|---|---|---|
| **A** | 能执行 `rg`，或 `grep` + `find` 齐全 | 全流程正常 |
| **B** | 只有内置搜索工具（如 IDE 搜索、语言服务） | 逐模式扫，轮次多，精度略降 |
| **C** | 只能逐文件读取 | 按 `12-search-playbook` 的 C 类五条降级执行 |

脚本只能区分 A / C（能检测 `rg`/`grep`/`find` 是否存在）。**B 由 Agent 侧判定**：脚本报 C 但 Agent 手上有搜索工具 → 覆写为 B。

C 类额外动作：

1. 启动时立即在 `state.json` 记 `capability: C`
2. 报告首行强制写：「无检索能力，结论基于抽样与命名推断，可信度中/低」
3. 规模画像卡的可信度栏直接标「低」

## 五、目录分类器（关键前置）

对 `top_dirs` 的每个 1–2 层目录打标签。**顺序敏感，命中即停**：

| 序 | 标签 | 判据（任一命中） |
|---|---|---|
| 1 | `gen` | 路径含 `gen/` `generated/` `auto/`；或目录内 >50% 文件带生成标记（`// Code generated` `@generated` `DO NOT EDIT` `_pb2.py` `.g.cs` `.designer.cs`） |
| 2 | `test` | 路径含 `test/` `tests/` `spec/` `__tests__/`；或 >50% 文件名匹配 `*Test*` `*_test*` `*.spec.*` `*_spec.*` |
| 3 | `asset` | >60% 文件为图片/字体/媒体/压缩包 |
| 4 | `doc` | >60% 文件为 `.md` `.rst` `.txt` `.adoc` `.pdf` |
| 5 | `config` | >50% 文件名含 `config` `conf` `settings` `env`；或扩展名集中在 `.ini` `.toml` `.properties` `.env` `.yaml` |
| 6 | `data` | >60% 为 `.json` `.csv` `.sql` `.xml` `.parquet`；或目录名含 `data` `dataset` `fixtures` `seed` `migration` |
| 7 | `page` | >50% 为 `.tsx` `.jsx` `.vue` `.svelte` `.html` `.cshtml` `.razor` `.css` `.scss`；或文件名多为 PascalCase 且目录名含 `page` `view` `screen` `component` |
| 8 | `code` | >60% 为编程语言实现文件（`.cs` `.py` `.java` `.go` `.ts` `.rs` `.cpp` 等） |
| 9 | `unknown` | 不满足以上 |

**为什么 gen 和 test 排最前**：`src/pages` 可能同时命中 `page` 和 `code`，但 `src/gen/pages` 应判为 `gen`。生成代码的排除优先级高于一切。

**为什么 page 在 code 之前**：前端项目的 `src/pages` 里是 `.tsx`，既是页面又是代码。判为 `page` 才能触发 `homogenize.py` 的同构检测，这是省预算的关键。

### 5.1 标签的用途

| 标签 | 用途 |
|---|---|
| `gen` | E2 早停：零精读，只记存在 |
| `test` | E10 早停：读测试代替读实现 |
| `page` | E1 早停：同构分组，只读差异文件 |
| `data` / `config` | E3 早停：抽样确认结构即停 |
| `doc` | 只读 README 与架构文档，其余跳过 |
| `code` | 正常探索 |
| `unknown` | 抽样 3 个文件判定，仍不明则标「未分类」 |

### 5.2 同构预检

对 `page` / `data` / `config` 标签的目录，额外调 `homogenize.py`：

```bash
python assets/homogenize.py <dir> --min-files 10 --diff-threshold 10
```

输出：

```json
{
  "dir": "src/Web/Pages",
  "groups": [
    { "fingerprint": "9f2a", "count": 41, "representative": "Home.cshtml", "diff_files": [] },
    { "fingerprint": "3c7d", "count": 6,  "representative": "OrderList.cshtml",
      "diff_files": ["UserDetail.cshtml", "ReportView.cshtml"] }
  ],
  "total_files": 47,
  "homogeneous_ratio": 0.87
}
```

结果进 search-pack 的 P1，供 E1 直接使用，不再现场 diff。

## 六、规模画像卡

输出给 GATE 1：

```markdown
## 规模画像

- 根目录：`<path>`（scope: `<sub>` 或 无）
- 有效文件：2,140（剔除生成 186 / 测试 340 / 三方）
- 有效代码行：约 487,000（`lines_degraded: false`）
- 主语言：C# 1420 / TypeScript 380 / Razor 210
- 构建入口：src/Api、src/Core
- 仓库：单仓库（1 个 .git）

### 目录性质

| 目录 | 文件 | 标签 | 同构 |
|---|---|---|---|
| src/Api | 420 | code | — |
| src/Core | 610 | code | — |
| src/Web/Pages | 380 | page | 87%（41/47 同构） |
| src/Data | 260 | code | — |
| config | 44 | config | — |
| docs | 90 | doc | — |

### 能力

检索：A（rg）
行数统计：完整

### 预警

- src/Web/Pages 高度同构，预计 E1 可省约 8,000 行预算
- 无测试目录，E10 不可用，S4 需多留预算
```

## 七、安全检查

| 检查 | 阈值 | 动作 |
|---|---|---|
| 文件数 | >50,000 | 强警告：「文件数异常，请确认路径或加 --scope」 |
| 顶层 `.git` 数 | >1 | 标「多仓库集合」，交 `pyramid-L0-L2` 处理 |
| 行数 | >2,000,000 | 提示「超大库，建议必须带 --scope」 |
| 单目录文件数 | >2,000 | 提示「单目录过大，将启用同构检测」 |
| `scope` 内文件数 | <10 | 提示「范围过小，探索价值有限」 |

## 八、update 模式的增量预检

读 `state.json`，比对当前状态：

| 比对项 | 变化 | 动作 |
|---|---|---|
| 文件数 | 变化 >30% | 建议重新 init（结构已变） |
| 文件数 | 变化 10%–30% | update，但重算档位 |
| 文件数 | 变化 <10% | update，沿用档位 |
| 主语言 top1 | 变了 | 提示，可能策略要改 |
| 目录标签分布 | 某目录标签变了 | 提示（如 `page` 变 `code`，说明重构了） |
| `git` HEAD | 变了 | 记入 `update_delta`，交 `10-resume-and-sync` 做三级判定 |

## 九、常见错误

| 错误 | 后果 |
|---|---|
| 固定 10 秒统计行数 | T3/T4 误报 degraded，档位判错 |
| 忽略 `vendor/` 但不记录 | 用户以为没看过三方依赖 |
| 分类器把 `src/pages` 判成 `code` | E1 不触发，白烧 8,000 行 |
| 不跑同构预检 | 到 S2 才现场 diff，慢且重复 |
| 能力 C 不标注 | 用户以为结论可信度高 |