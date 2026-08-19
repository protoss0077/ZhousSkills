---
name: python-base
description: Python 语言层编码规范（Python 3.11+）。基于官方文档与 PEP 8，覆盖数据模型、OOP 设计、异常体系、迭代器与生成器、装饰器、模式匹配、类型系统、并发模型、性能优化、标准库精选、I/O 与序列化、安全编码、项目打包、测试全栈 14 个维度。用于代码审查与开发规范。
version: "1.0.0"
domain: backend
triggers: Python, Python 3.11, Python 3.12, Python 3.13, 编码规范, 代码审查, PEP 8, 类型注解, typing, async, asyncio, dataclass, Protocol, pattern matching, 装饰器, 生成器, pytest
role: python-developer
scope: language
output-format: code + rules
---

# Python Base - 现代 Python 编码规范

## 技能定位

现代 Python（3.11+）编码规范与审查标准。基于 [Python 官方文档](https://docs.python.org/3/) 和 [PEP 8](https://peps.python.org/pep-0008/)，覆盖数据模型、OOP、异常、迭代器、装饰器、模式匹配、类型系统、并发、性能、标准库、I/O、安全、打包、测试 14 个维度。

**适用范围：**
- Python 3.11+ 项目
- CLI 工具、Web 后端（FastAPI / Django / Flask）、数据处理脚本
- 库开发（开源 / 内部）
- 数据科学项目（编码规范部分）

**不适用：**
- Python 2.x（已 EOL）
- MicroPython / CircuitPython 等嵌入式变体
- Jupyter Notebook 交互式探索（规范宽松）

---

## 核心工作流

### 1. 编码规范查询流程

用户问"Python 中 XX 怎么写"或"XX 的规范是什么"时：

```
1. 识别场景关键词 → 查 Scene Routing 表
2. 定位到具体 reference 文件 → 读取对应章节
3. 给出规则 + 代码示例（✅ 正确 vs ❌ 错误）
4. 如有跨文件关联（如"异步生成器"→ concurrency.md + iterators-generators.md），同时引用
```

### 2. 代码审查流程

对 Python 代码做规范审查时：

```
1. 通读代码，识别涉及的规范维度
2. 逐维度查 Reference Guide，对照 MUST DO / MUST NOT DO 检查
3. 问题按三级分类：
   - 🔴 漏洞 / 严重 BUG（安全风险、数据损坏、崩溃）
   - 🟡 强建议（性能、可维护性、可测试性明显缺陷）
   - 🔵 建议（风格、命名、可读性优化）
4. 每个问题给出：定位 → 规则引用 → 修复代码
```

### 3. 新文件 / 项目创建流程

创建新 Python 文件或项目结构时：

```
1. 查 packaging.md → 项目结构（src layout）+ pyproject.toml 规范
2. 查 type-system.md → 类型注解规范
3. 查 oop-design.md → 类设计原则
4. 查 exception-design.md → 异常设计
5. 查 security.md → 是否涉及安全敏感操作
6. 查 testing.md → 测试规范
```

---

## Reference Guide

| 文件 | 覆盖场景 |
|------|----------|
| `data-model.md` | 对象模型、dunder 协议、描述符、property、`__slots__` |
| `oop-design.md` | 继承 / MRO、ABC、Mixin、SOLID、dataclass、组合 vs 继承 |
| `exception-design.md` | 异常层次、自定义异常、异常链 `raise...from`、ExceptionGroup / `except*` |
| `iterators-generators.md` | 迭代器协议、生成器、`yield from`、itertools、惰性求值 |
| `decorators.md` | 装饰器模式、工厂、类装饰器、`functools.wraps`、ParamSpec |
| `pattern-matching.md` | 结构化模式匹配（Python 3.10+）、PEP 634/635/636 |
| `type-system.md` | 类型注解、PEP 695、TypeVar、Protocol、TypeGuard、mypy |
| `concurrency.md` | GIL、threading、multiprocessing、asyncio、concurrent.futures |
| `performance.md` | Profiling、数据结构选型、内存优化、C 扩展、性能陷阱 |
| `standard-library.md` | 常用标准库精选：re/json/csv/datetime/collections/functools/itertools 等 |
| `io-serialization.md` | I/O 流、编码处理、pickle 安全、JSON/CSV/TOML 序列化 |
| `security.md` | secrets/hashlib/hmac、注入防护、密码存储、subprocess 安全 |
| `packaging.md` | src layout、pyproject.toml、uv/poetry、PyPI 发布、Docker |
| `testing.md` | pytest 全栈：fixtures、mocking、参数化、coverage、property-based |

---

## Scene Routing

| 场景 | 入口文件 | 补充参考 |
|------|----------|----------|
| 问"这个类该怎么设计" | `oop-design.md` | `data-model.md`, `type-system.md` |
| 问"异常该怎么捕获/自定义" | `exception-design.md` | `concurrency.md`（异步异常） |
| 问"装饰器怎么写" | `decorators.md` | `type-system.md`（ParamSpec） |
| 问"生成器/迭代器怎么用" | `iterators-generators.md` | `performance.md`（惰性求值） |
| 问"类型注解/泛型/Protocol" | `type-system.md` | `oop-design.md`（dataclass） |
| 问"async/await 怎么用" | `concurrency.md` | `iterators-generators.md`（异步生成器） |
| 问" threading vs multiprocessing vs asyncio" | `concurrency.md` | `performance.md` |
| 问"pattern matching 怎么用" | `pattern-matching.md` | `data-model.md`（`__match_args__`） |
| 问"项目结构怎么组织" | `packaging.md` | `testing.md` |
| 问"怎么写单元测试" | `testing.md` | `packaging.md`（pytest 配置） |
| 问"性能怎么优化" | `performance.md` | `concurrency.md`（并行） |
| 问"标准库 XX 怎么用" | `standard-library.md` | 对应专题文件 |
| 问"文件读写/编码/序列化" | `io-serialization.md` | `security.md`（pickle 安全） |
| 问"怎么防止注入/安全编码" | `security.md` | `io-serialization.md` |
| 问"命名/格式/PEP 8" | `type-system.md`（命名章节） | 全部文件（均有 PEP 8 要点） |
| 做代码审查 | 全部文件 | 按三级分类输出 |

---

## MUST DO

### 通用原则
- **MD1** 所有新项目必须使用 Python 3.11+，推荐使用最新稳定版
- **MD2** 所有公开函数/方法必须有类型注解（参数 + 返回值）
- **MD3** 所有 `open()` 调用必须用 `with` 语句，必须显式指定 `encoding="utf-8"`
- **MD4** 所有外部输入（HTTP 参数、配置文件、用户输入）必须做验证，禁止信任外部数据
- **MD5** 所有模块级 logger 必须用 `logging.getLogger(__name__)`，禁止 `logging.getLogger()`
- **MD6** 所有字符串格式化优先使用 f-string（Python 3.6+），不用 `%` 或 `.format()`
- **MD7** 所有可变默认参数必须用 `None` 哨兵，禁止 `def func(items=[])`

### 命名（PEP 8）
- **MD8** 类名用 `CapWords`（PascalCase），如 `UserService`
- **MD9** 函数/方法名、变量名用 `snake_case`，如 `get_user_by_id`
- **MD10** 常量用全大写 `UPPER_SNAKE_CASE`，如 `MAX_RETRIES = 3`
- **MD11** 私有成员用单下划线前缀 `_name`，模块内部用 `__name`（name mangling）
- **MD12** 类型变量用 `T`、`T_co`（协变）、`T_contra`（逆变）

### 类与 OOP 设计
- **MD13** 优先使用组合而非继承
- **MD14** 定义 `__eq__` 时必须同时定义 `__hash__`
- **MD15** 始终实现 `__repr__`，方便调试
- **MD16** 比较方法应返回 `NotImplemented`，让解释器尝试反向操作
- **MD17** dataclass 优先用于数据容器类（自动生成 `__init__`/`__eq__`/`__repr__`）
- **MD18** 多继承只用 Mixin 模式，Mixin 类不定义 `__init__`

### 异常处理
- **MD19** 捕获异常必须指定具体类型，禁止裸 `except:` 或 `except Exception:`（除非在最外层兜底）
- **MD20** 重新抛出异常必须保留异常链：`raise NewError(...) from original_error`
- **MD21** 自定义异常必须继承自模块级基类（如 `class MyAppError(Exception)`）
- **MD22** 使用 EAFP 风格（try/except），而非 LBYL（if 检查），除非检查成本极低

### 异步与并发
- **MD23** IO 密集型用 asyncio，CPU 密集型用 multiprocessing
- **MD24** async 函数中禁止调用阻塞操作（`time.sleep`、`requests.get`、同步 I/O）
- **MD25** 使用 `asyncio.TaskGroup`（Python 3.11+）管理并发任务，不用 `gather`
- **MD26** 线程间共享状态必须用 `threading.Lock` 或线程安全数据结构（`queue.Queue`）

### 安全
- **MD27** 数据库查询必须用参数化查询，禁止字符串拼接 SQL
- **MD28** 密码必须用 `bcrypt` / `argon2` 哈希，禁止 MD5/SHA
- **MD29** 安全令牌必须用 `secrets` 模块，禁止 `random`
- **MD30** `subprocess` 必须用参数列表，禁止 `shell=True` + 用户输入

### 性能
- **MD31** 已知大小的集合必须预分配（`list` 用 `[None] * n`，`dict` 用 `{}` 即可）
- **MD32** 大数据集处理必须用生成器惰性求值，禁止一次性 `readlines()`
- **MD33** 字符串拼接超过 5 次用 `"".join(parts)`，不用 `+=` 循环

### 测试
- **MD34** 每个模块必须有对应的 `test_*.py` 文件
- **MD35** 测试函数命名必须 `test_<行为>_<场景>`，如 `test_login_invalid_password`
- **MD36** 必须设置覆盖率门槛（`--cov-fail-under=80`）

---

## MUST NOT DO

### 通用禁令
- **MN1** 禁止 `from module import *`（命名空间污染，IDE 无法追踪）
- **MN2** 禁止裸 `except:` 或 `except Exception:`（除最外层兜底），必须指定具体异常类型
- **MN3** 禁止 `eval()` / `exec()` 执行用户输入（任意代码执行漏洞）
- **MN4** 禁止 `pickle.loads()` 反序列化不可信数据（任意代码执行漏洞）
- **MN5** 禁止在循环中修改正在迭代的列表（用 `list[:]` 副本或列表推导）
- **MN6** 禁止 `datetime.utcnow()`（Python 3.12 弃用），用 `datetime.now(timezone.utc)`
- **MN7** 禁止 `time.time()` 测量耗时（受系统时钟影响），用 `time.perf_counter()`
- **MN8** 禁止 `float` 做金融/精确计算，用 `decimal.Decimal`

### 类型与 OOP 禁令
- **MN9** 禁止 `def func(items=[]):` 可变默认参数（所有调用共享同一对象）
- **MN10** 禁止在 `__init__` 之外的地方给实例属性赋值（破坏可读性）
- **MN11** 禁止只定义 `__eq__` 不定义 `__hash__`（对象不可哈希）
- **MN12** 禁止用 `type(obj) == SomeClass` 检查类型，用 `isinstance(obj, SomeClass)`

### 并发禁令
- **MN13** 禁止在 async 函数中调用阻塞操作（`requests.get`、`time.sleep`、同步文件 I/O）
- **MN14** 禁止 `threading.Lock` 嵌套获取（死锁），用 `with lock:` 自动释放
- **MN15** 禁止 `multiprocessing` 传递不可 pickle 的对象（lambda、嵌套函数、连接对象）
- **MN16** 禁止 daemon 线程做关键操作（进程退出时强制终止，不保证数据一致）

### 安全禁令
- **MN17** 禁止日志中输出密码、Token、连接字符串等敏感信息
- **MN18** 禁止用 `random` 做安全相关随机数，必须用 `secrets`
- **MN19** 禁止硬编码密钥/密码，必须用环境变量或密钥管理服务
- **MN20** 禁止禁用 TLS 验证（`ssl.CERT_NONE`），保持默认证书验证

### 性能禁令
- **MN21** 禁止 `list.count() > 0` 检查存在性（O(n)），用 `any()` 或 `in`
- **MN22** 禁止全局变量在函数内频繁查找（每次访问都查全局命名空间），用局部变量缓存
- **MN23** 禁止 `f.read()` 读大文件（全部加载到内存），用 `for line in f:` 逐行迭代

### I/O 禁令
- **MN24** 禁止 `open()` 不指定 `encoding`（跨平台编码不一致）
- **MN25** 禁止 `open()` 不用 `with`（文件句柄泄漏）
- **MN26** 禁止 CSV 操作不指定 `newline=""`（Windows 下多余空行）
