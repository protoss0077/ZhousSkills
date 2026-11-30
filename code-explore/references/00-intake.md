# 00 入参与准入

## 目的

在花任何预算之前，把「能不能探、探哪里、探多深」三件事锁死。
本文件不做扫描、不做判定，只做校验与归一。

## 一、必填项

| 项 | 要求 | 缺省处理 |
|---|---|---|
| `dir` | 目录路径 | **必须索取，禁止猜测**。用户只说「这个项目」而未指路径时，反问一句 |
| `mode` | init / update | 按 `state.json` 是否存在自动判定 |

## 二、路径安全闸

### 2.1 规范化

```python
abs  = os.path.abspath(os.path.expanduser(dir))
real = os.path.realpath(abs)      # 解符号链接
```

后续一切路径判断用 `real`，不用 `abs`。

### 2.2 拒绝清单

命中任一条即中止，并说明原因：

| 条件 | 原因 |
|---|---|
| `real == '/'` 或 `real == os.path.expanduser('~')` | 根目录/家目录，范围无意义 |
| `real` 是系统目录前缀（`/usr` `/etc` `/var` `/bin` `/System` `/Library` `C:\Windows` `C:\Program Files`） | 非业务代码 |
| `real` 是磁盘根（Windows 盘符根、挂载点根） | 同上 |
| `real` 是符号链接且指向上述任一 | 同上 |
| 目录内有效代码文件数 = 0 | 无可探内容（先跑一次轻量统计再判） |
| 目录内存在 `.explore/` 但 `state.json` 损坏 | 报错，让用户决定重建或修复 |

### 2.3 只读声明

首次创建 `.explore/` 时向用户提示一次：

> 会在 `<dir>/.explore/` 下创建知识库与阶段产物。该目录是探索交付物，可直接交给同事。
> 建议加入 `.gitignore`；若希望随代码版本管理，则不要忽略。
> 除 `.explore/` 外，本流程不会修改任何文件。

用户未反对即继续。

## 三、mode 判定细则

| 观察 | 判定 |
|---|---|
| 无 `.explore/state.json` | `init` |
| 有，且用户说「更新 / 重新看看 / 代码变了 / 同步一下」 | `update` |
| 有，且用户说「重新探索 / 从头来 / 之前的不对」 | `init`，先 `os.rename` 为 `.explore.bak.<YYYYmmddHHMMSS>` |
| 有，但用户没说意图 | 反问：「检测到已有知识库（更新于 <date>），要更新还是重新探索？」 |

`update` 模式下额外读 `state.json` 的 `snapshot`、`budget.spent`、`deepened`，交给 `01-precheck` 做增量判定。

## 四、旧版迁移（.recon/ → .explore/）

检测顺序：

| 序 | 观察 | 动作 |
|---|---|---|
| 1 | 有 `.explore/` 且有 `.recon/` | 报错中止，要求用户人工处理（避免双份事实源） |
| 2 | 有 `.recon/` 且无 `.explore/` | 提示迁移 |
| 3 | 都没有 | 正常 init |

迁移提示：

> 检测到旧版知识库 `.recon/`（<N> 张卡，更新于 <date>）。
> 是否重命名为 `.explore/`？只改名，不重算，不丢内容。
> [1] 迁移  [2] 不迁移，中止本次探索

选 [1] 后执行：

```python
os.rename(dir/".recon", dir/".explore")
# 读 state.json，写 migrated_from: ".recon"、migrated_at
# 扫描卡片 frontmatter，把 path 中的 ".recon" 替换为 ".explore"
# 跑一次 kb_reindex.py 重建派生文件
```

选 [2]：中止，不产生任何副作用。

**不做的事**：不自动升级卡格式（旧卡可能没有 `claims[]`），只在 reindex 时对缺 claims 的卡标 `legacy: true`，并在 memo 的「未覆盖」节列出「N 张旧卡未升级为 claim 结构」。

## 五、可选参数

### 5.1 `--scope <相对路径>`

限定探索范围。校验：

| 检查 | 不通过的处理 |
|---|---|
| 规范化后必须以 `real` 为前缀 | 拒绝，报「scope 不在 dir 内」 |
| 必须是已存在目录 | 拒绝 |
| 不能等于 `real` 本身 | 视为未指定 |
| 不能是 `.explore/` 内部 | 拒绝 |

**scope 的语义**：后续一切统计、判定、预算都以 scope 为根。**T4 带 scope 时按 scope 内规模重判档位**（见 `02-tiering` 的 3.1）。

### 5.2 `--strategy P|F|L|Y`

用户强制指定策略。记录为 `forced_strategy`，`03-strategy` 跳过算法直接采用，但仍要输出判定依据供用户核对。

### 5.3 `--depth quick|standard|deep`

强制指定深度。影响预算系数与阶段集（见 `04-depth-and-stages`）。

### 5.4 `--goal <目的>`

自由文本。写入 `state.json.goal`。用途：

| 有无 goal | 差异 |
|---|---|
| 有 | S7 可给改进方案；预算系数 ×1.2；建议表增加「与 goal 的相关度」列 |
| 无 | S7 只出技术债；建议表按通用六维评分 |

## 六、输出

```yaml
intake:
  dir: /abs/real/path
  scope: null | /abs/real/path/sub
  mode: init | update
  forced_strategy: null | P|F|L|Y
  forced_depth: null | quick|standard|deep
  goal: "" | "..."
  migrated_from: null | ".recon"
  kb_exists: false | true
  warnings: []
    # 例：["scope 内文件数 < 10，探索价值有限"]
```

交给 `01-precheck`。

## 七、常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 猜路径（「大概是 ./src」） | 探错对象，全盘返工 | 必须索取 |
| 用 `abs` 不用 `real` | 符号链接绕过安全闸 | 一律 `realpath` |
| scope 未校验前缀 | 可能探到 `../` 外部 | 前缀校验 + `realpath` |
| 自动迁移 `.recon/` | 用户不知情丢旧结构 | 必须确认 |
| 覆盖 `.explore/` 做「重新探索」 | 丢历史知识 | 先备份再重建 |