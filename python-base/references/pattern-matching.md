# 结构化模式匹配 (Pattern Matching)

> 对标 Python 官方文档：https://docs.python.org/3/reference/compound_stmts.html#the-match-statement
> 适用版本：Python 3.10+（Python 3.11+ 增强）

`match`/`case` 是 Python 3.10 引入的结构化模式匹配语法（PEP 634/635/636）。它不是 `switch` 的简单翻版，而是一个强大的**解构 + 绑定 + 守卫**工具。

---

## 1. 基本语法

```python
# ✅ match/case 基础：替代 if/elif 链
def handle_status(status: int) -> str:
    match status:
        case 200:
            return "OK"
        case 301 | 302:      # OR 模式
            return "Redirect"
        case 404:
            return "Not Found"
        case 500 | 502 | 503:
            return "Server Error"
        case _:               # 通配符（必须有）
            return f"Unknown: {status}"

print(handle_status(404))  # "Not Found"
```

> **关键区别**：`match` 不是简单的值比较。它进行**结构化匹配**，可以解构复杂对象并绑定变量。

---

## 2. 字面量模式、捕获模式、通配符模式

```python
# ✅ 字面量模式：匹配常量
def command(cmd: str) -> None:
    match cmd:
        case "quit":
            print("Exiting")
        case "help":
            print("Available: quit, help, status")
        case _:
            print(f"Unknown command: {cmd}")

# ✅ 捕获模式：将匹配值绑定到变量
def process_event(event: tuple[str, object]) -> None:
    match event:
        case ("click", (x, y)):       # 解构 + 捕获 x, y
            print(f"Click at ({x}, {y})")
        case ("keypress", key):        # 捕获 key
            print(f"Key pressed: {key}")
        case ("scroll", delta):
            print(f"Scrolled: {delta}")

process_event(("click", (100, 200)))  # Click at (100, 200)
process_event(("keypress", "Enter"))   # Key pressed: Enter
```

### ⚠️ 捕获变量名冲突陷阱

```python
# ❌ 陷阱：小写变量名会被当作捕获模式（而非匹配值）
STATUS_OK = 200

def bad_match(status: int) -> str:
    match status:
        case STATUS_OK:       # 这是大写常量名 → 字面量模式 ✅
            return "OK"
        case status_ok:       # 这是小写 → 捕获模式！匹配任何值！
            return "anything"  # 永远不会到这里
    return "unreachable"

# ✅ 解决方案：用点号限定（如模块名.常量）或大写常量
import http
def good_match(status: int) -> str:
    match status:
        case http.HTTPStatus.OK:  # 带点号的名称 → 值匹配
            return "OK"
        case 404:                  # 字面量
            return "Not Found"
        case _:
            return "Unknown"
```

---

## 3. 序列模式

```python
from typing import Any

# ✅ 序列模式：匹配 list/tuple 的结构
def analyze(data: list[int]) -> str:
    match data:
        case []:
            return "empty"
        case [single]:
            return f"single: {single}"
        case [first, second]:
            return f"pair: {first}, {second}"
        case [first, *rest]:
            return f"first: {first}, rest: {rest}"
        case _:
            return "too many"

print(analyze([]))             # empty
print(analyze([42]))           # single: 42
print(analyze([1, 2]))         # pair: 1, 2
print(analyze([1, 2, 3, 4]))   # first: 1, rest: [2, 3, 4]

# ✅ 嵌套序列解构
def process_points(points: list[tuple[int, int]]) -> None:
    match points:
        case [(0, 0)]:
            print("origin only")
        case [(x, y), *rest] if x == 0 and y == 0:
            print(f"starts at origin, {len(rest)} more points")
        case [(x, y), *_]:
            print(f"starts at ({x}, {y})")

process_points([(0, 0), (1, 2), (3, 4)])  # starts at origin, 2 more points
```

---

## 4. 映射模式

```python
from typing import Any

# ✅ 映射模式：匹配 dict 的结构和键
def handle_config(config: dict[str, Any]) -> None:
    match config:
        case {"type": "database", "host": host, "port": port}:
            print(f"Connect to {host}:{port}")
        case {"type": "cache", "backend": "redis"}:
            print("Using Redis cache")
        case {"type": "cache", **rest}:
            print(f"Unknown cache backend: {rest}")
        case {"type": unknown_type}:
            print(f"Unknown type: {unknown_type}")
        case {}:
            print("Empty config")

handle_config({"type": "database", "host": "localhost", "port": 5432})
# Connect to localhost:5432
```

> **注意**：映射模式只检查指定的键是否存在，多余的键不影响匹配（类似"部分匹配"）。

---

## 5. 类模式（含 positional patterns）

```python
from dataclasses import dataclass

# ✅ 定义可匹配的类
@dataclass
class Point:
    x: float
    y: float

@dataclass
class Line:
    start: Point
    end: Point

@dataclass
class Circle:
    center: Point
    radius: float

def describe_shape(shape: object) -> str:
    match shape:
        case Point(0, 0):                      # 位置参数匹配
            return "origin point"
        case Point(x, y) if x == y:           # 捕获 + guard
            return f"diagonal point at ({x}, {y})"
        case Point(x, y):
            return f"point at ({x}, {y})"
        case Line(Point(0, 0), Point(x, y)):   # 嵌套类模式
            return f"line from origin to ({x}, {y})"
        case Circle(Point(x, y), r) if r > 0:
            return f"circle at ({x}, {y}) with radius {r}"
        case Circle(center, 0):
            return f"degenerate circle (point) at {center}"
        case _:
            return "unknown shape"

print(describe_shape(Point(3, 4)))            # point at (3.0, 4.0)
print(describe_shape(Line(Point(0, 0), Point(5, 5))))  # line from origin to (5.0, 5.0)
print(describe_shape(Circle(Point(1, 2), 3)))  # circle at (1.0, 2.0) with radius 3.0
```

### `__match_args__` 自定义位置匹配

```python
class Color:
    __match_args__ = ("r", "g", "b")  # 定义位置参数的属性名

    def __init__(self, r: int, g: int, b: int) -> None:
        self.r = r
        self.g = g
        self.b = b

    def __repr__(self) -> str:
        return f"Color({self.r}, {self.g}, {self.b})"

def describe_color(c: Color) -> str:
    match c:
        case Color(255, 255, 255):
            return "white"
        case Color(0, 0, 0):
            return "black"
        case Color(r, g, 0) if r > 200 and g > 200:
            return "light yellow-ish"
        case Color(r, g, b):
            return f"rgb({r}, {g}, {b})"

print(describe_color(Color(255, 255, 255)))  # white
```

---

## 6. OR 模式与 Guard 条件

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Response:
    status: int
    body: str

# ✅ OR 模式 (|)：多个模式匹配同一分支
def classify(resp: Response) -> str:
    match resp:
        case Response(200 | 201 | 204, _):
            return "success"
        case Response(301 | 302, body) if body.startswith("http"):
            return f"redirect to {body}"
        case Response(400 | 401 | 403, body):
            return f"client error: {body}"
        case Response(500 | 502 | 503, _):
            return "server error"
        case _:
            return "unknown"

# ✅ Guard 条件 (if)：复杂条件判断
def route_request(method: str, path: str) -> str:
    match (method, path):
        case ("GET", "/"):
            return "index"
        case ("GET", path) if path.startswith("/api/"):
            return f"api: {path}"
        case ("POST", path) if path.startswith("/api/") and len(path) > 5:
            return f"api mutation: {path}"
        case (_, path) if path.endswith(".html"):
            return f"static: {path}"
        case _:
            return "404"

print(route_request("GET", "/api/users"))   # api: /api/users
```

---

## 7. 解构赋值高级模式

```python
from typing import Any

# ✅ 深度解构复杂数据结构
def process_json(data: dict[str, Any]) -> None:
    match data:
        case {
            "users": [
                {"name": str(), "role": "admin"},
                *rest
            ],
            "meta": {"version": version},
        }:
            print(f"Found admin, version {version}, {len(rest)} more users")
        case {"users": [], "meta": {"version": version}}:
            print(f"No users, version {version}")
        case _:
            print("unrecognized structure")

# ✅ 与 type() 结合做类型分派
def format_value(value: object) -> str:
    match value:
        case int() | float():
            return f"number: {value}"
        case str():
            return f"string: {value!r}"
        case list() | tuple():
            return f"sequence of {len(value)} items"
        case dict():
            return f"mapping with {len(value)} keys"
        case None:
            return "null"
        case _:
            return f"other: {type(value).__name__}"

print(format_value(42))        # number: 42
print(format_value("hello"))   # string: 'hello'
print(format_value([1,2,3]))   # sequence of 3 items
```

---

## 8. match vs if/elif 链的选择

| 场景 | 推荐 | 原因 |
|---|---|---|
| 简单值判断（2-3 个分支） | `if/elif` | 更直观 |
| 复杂结构解构 | `match` | 大幅减少代码量 |
| 需要同时绑定多个变量 | `match` | 捕获模式一次完成 |
| 类型分派 | `match` + 类模式 | 比 `isinstance` 链更清晰 |
| 需要 `isinstance` + 属性访问 | `match` | 一步到位 |

```python
# ❌ if/elif 版本：冗长
def handle_old(event: dict) -> str:
    if event.get("type") == "click" and "x" in event and "y" in event:
        x, y = event["x"], event["y"]
        return f"click ({x}, {y})"
    elif event.get("type") == "keypress":
        key = event.get("key", "unknown")
        return f"key: {key}"
    return "unknown"

# ✅ match 版本：清晰、解构与绑定一步完成
def handle_new(event: dict) -> str:
    match event:
        case {"type": "click", "x": x, "y": y}:
            return f"click ({x}, {y})"
        case {"type": "keypress", "key": key}:
            return f"key: {key}"
        case {"type": other}:
            return f"unknown: {other}"
    return "unknown"
```

---

## 9. PEP 要点

- **PEP 634** — 规范定义：语法和匹配语义
- **PEP 635** — 动机和原理：为什么需要模式匹配
- **PEP 636** — 教程：面向开发者的入门指南

核心设计决策：
- `case` 不是表达式（不像 Rust 的 `match`），是语句
- 不支持 fallthrough（不像 C `switch`）
- `_` 是通配符模式，不是变量（不会被绑定到外层）
- 大写名称和带点号的名称是**值模式**（匹配值），小写名称是**捕获模式**（绑定变量）

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| 小写名称当常量匹配 | 小写名称是捕获模式，匹配一切 | 使用大写常量或 `module.CONSTANT` |
| 忘记 `_` 兜底分支 | 无匹配时静默跳过 | 总是加 `case _:` |
| 不可哈希对象做键匹配 | dict 匹配要求键可哈希 | 确保匹配值类型正确 |
| OR 模式中变量绑定不一致 | `case A(x) | B(x)` 要求 x 绑定到相同位置 | 确保 OR 分支结构兼容 |
| match 不是表达式 | 不能赋值 `result = match ...` | 在 case 分支中 return 或赋值 |
| 通配符 `_` 被当变量使用 | `_` 是通配符，不绑定值 | 用有意义的变量名代替 |
