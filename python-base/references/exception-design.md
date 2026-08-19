# 异常体系设计 (Exception Design)

> 对标 Python 官方文档：https://docs.python.org/3/library/exceptions.html
> 适用版本：Python 3.11+

异常是 Python 控制流的重要组成部分。正确使用异常，能让代码更健壮、错误信息更清晰。

---

## 1. 异常层次结构

> 官方文档：[Built-in Exceptions](https://docs.python.org/3/library/exceptions.html)

```
BaseException
 ├── BaseExceptionGroup        # Python 3.11+
 ├── GeneratorExit
 ├── KeyboardInterrupt
 ├── SystemExit
 └── Exception
      ├── ArithmeticError
      │    ├── ZeroDivisionError
      │    ├── OverflowError
      │    └── FloatingPointError
      ├── AssertionError
      ├── AttributeError
      ├── ImportError
      │    └── ModuleNotFoundError
      ├── LookupError
      │    ├── IndexError
      │    └── KeyError
      ├── OSError
      │    ├── FileNotFoundError
      │    ├── PermissionError
      │    ├── ConnectionError
      │    └── TimeoutError
      ├── TypeError
      ├── ValueError
      │    └── UnicodeError
      ├── RuntimeError
      │    ├── NotImplementedError
      │    └── RecursionError
      └── Warning (及其子类)
```

### 关键区分

| 异常 | 含义 | 应被捕获？ |
|---|---|---|
| `SystemExit` | `sys.exit()` 触发 | 几乎不 |
| `KeyboardInterrupt` | Ctrl+C | 几乎不 |
| `GeneratorExit` | 生成器关闭 | 几乎不 |
| `Exception` | 所有"正常"错误的基类 | ✅ 通常捕获这一层 |

```python
# ❌ 错误：捕获 BaseException 会吞没 Ctrl+C 和 sys.exit()
try:
    do_something()
except BaseException:
    pass  # 永远无法中断程序！

# ✅ 正确：捕获 Exception
try:
    do_something()
except Exception as e:
    logger.error(f"Failed: {e}")
```

---

## 2. 自定义异常设计规范

```python
# ✅ 设计原则：
# 1. 继承 Exception（而非 BaseException）
# 2. 以项目/模块名为前缀，避免命名冲突
# 3. 提供有意义的属性，方便调试
# 4. 继承层次反映业务语义

class AppError(Exception):
    """应用级异常基类"""

class ConfigurationError(AppError):
    """配置错误"""
    def __init__(self, key: str, reason: str) -> None:
        self.key = key
        self.reason = reason
        super().__init__(f"Invalid config '{key}': {reason}")

class ValidationError(AppError):
    """输入校验错误"""
    def __init__(self, field: str, value: object, message: str) -> None:
        self.field = field
        self.value = value
        self.message = message
        super().__init__(f"Field '{field}'={value!r}: {message}")

class NotFoundError(AppError):
    """资源未找到"""
    def __init__(self, resource: str, id: object) -> None:
        self.resource = resource
        self.id = id
        super().__init__(f"{resource} not found: {id}")
```

---

## 3. 异常链：`raise ... from ...`

```python
# ✅ 使用 raise ... from ... 保留原始异常上下文
class Database:
    def query(self, sql: str) -> list:
        try:
            # 模拟底层数据库驱动抛出的异常
            raise ConnectionError("connection lost")
        except ConnectionError as e:
            raise AppError(f"Database query failed: {sql}") from e

# ❌ 丢失原始异常信息（只有 Python 3 的隐式链，不够清晰）
class Database:
    def query(self, sql: str) -> list:
        try:
            raise ConnectionError("connection lost")
        except ConnectionError:
            raise AppError(f"Database query failed: {sql}")
            # 隐式链：__context__ 被设置，但 __cause__ 为 None

try:
    Database().query("SELECT * FROM users")
except AppError as e:
    print(e)              # Database query failed: SELECT * FROM users
    print(e.__cause__)    # connection lost  (使用 from 时)
    # traceback 显示完整链
```

> **规则**：在 `except` 块中抛出新异常时，始终使用 `raise ... from ...`。

---

## 4. ExceptionGroup 与 `except*` (Python 3.11+)

`ExceptionGroup` 允许将多个不相关异常打包处理，`except*` 按类型分流。

```python
# ✅ 使用 except* 处理并发任务中的多个异常
import concurrent.futures

def validate_name(name: str) -> None:
    if not name:
        raise ValueError("name is empty")

def validate_age(age: int) -> None:
    if age < 0:
        raise ValueError(f"invalid age: {age}")

def validate_email(email: str) -> None:
    if "@" not in email:
        raise TypeError(f"invalid email: {email}")

# 并发执行校验，可能同时产生多个异常
errors: list[Exception] = []
for validator, args in [
    (validate_name, ("",)),
    (validate_age, (-1,)),
    (validate_email, ("bad",)),
]:
    try:
        validator(*args)
    except Exception as e:
        errors.append(e)

if errors:
    raise ExceptionGroup("Validation failed", errors)

# ✅ 处理端：使用 except* 分流
try:
    raise ExceptionGroup("Validation failed", [
        ValueError("name is empty"),
        ValueError("invalid age: -1"),
        TypeError("invalid email: bad"),
    ])
except* ValueError as eg:
    for e in eg.exceptions:
        print(f"ValueError: {e}")
except* TypeError as eg:
    for e in eg.exceptions:
        print(f"TypeError: {e}")
# 输出：
# ValueError: name is empty
# ValueError: invalid age: -1
# TypeError: invalid email: bad
```

---

## 5. try/except/else/finally 完整语义

```python
def read_config(path: str) -> dict:
    """
    else 块：没有异常时执行（适合放"成功路径"的后续逻辑）
    finally 块：无论如何都执行（资源清理）
    """
    f = None
    try:
        f = open(path, "r")
        data = f.read()
    except FileNotFoundError as e:
        raise ConfigurationError("config_path", f"file not found: {path}") from e
    except PermissionError as e:
        raise ConfigurationError("config_path", f"no permission: {path}") from e
    else:
        # 无异常时执行：解析数据
        import json
        try:
            return json.loads(data)
        except json.JSONDecodeError as e:
            raise ConfigurationError("config_format", str(e)) from e
    finally:
        # 始终执行：关闭文件
        if f is not None:
            f.close()
```

### 执行顺序总结

```
try 块
  ├─ 无异常 → else 块 → finally 块
  └─ 有异常 → except 块 → finally 块
       └─ except 中未匹配 → finally 块 → 异常向上传播
```

---

## 6. 异常吞没 vs 异常传播

```python
# ❌ 错误：异常吞没（silent failure）
def get_user(user_id: int) -> dict | None:
    try:
        return db.query(user_id)
    except Exception:
        return None  # 所有错误都变成 None，包括网络断开、数据库崩溃

# ✅ 正确：精确捕获，让其他异常传播
def get_user(user_id: int) -> dict | None:
    try:
        return db.query(user_id)
    except KeyError:
        return None  # 用户不存在是预期情况
    # ConnectionError、TimeoutError 等会自然传播

# ✅ 吞没异常的唯一正当理由：记录日志 + 转换
def get_user(user_id: int) -> dict | None:
    try:
        return db.query(user_id)
    except KeyError:
        return None
    except Exception as e:
        logger.exception(f"Unexpected error querying user {user_id}")
        raise  # re-raise，不吞没
```

---

## 7. 上下文管理器中的异常处理

```python
import contextlib
from typing import Iterator

# ✅ 上下文管理器自动处理资源清理
@contextlib.contextmanager
def transaction(db: "Database") -> Iterator[None]:
    db.begin()
    try:
        yield  # 用户代码在此执行
    except Exception:
        db.rollback()
        raise   # 重新抛出，不吞没
    else:
        db.commit()

# 使用
with transaction(db):
    db.execute("INSERT INTO users ...")
    db.execute("UPDATE accounts ...")
# 异常时自动 rollback，无异常时 commit
```

---

## 8. bare except 的危害

```python
# ❌ 严禁：bare except 捕获一切（包括 SystemExit、KeyboardInterrupt）
try:
    process()
except:
    pass

# ❌ 不推荐：except Exception 但无日志
try:
    process()
except Exception:
    pass

# ✅ 正确：精确捕获 + 日志
try:
    result = process()
except (ValueError, TypeError) as e:
    logger.warning(f"Input error: {e}")
    result = default_value()
```

---

## 9. EAFP vs LBYL

```python
# LBYL (Look Before You Leap) — 先检查后操作
def get_value_v1(d: dict, key: str) -> int:
    if key in d:
        return d[key]
    return 0

# ✅ EAFP (Easier to Ask Forgiveness than Permission) — Pythonic 风格
def get_value_v2(d: dict, key: str) -> int:
    try:
        return d[key]
    except KeyError:
        return 0

# ✅ 更简洁：dict.get 替代
def get_value_v3(d: dict, key: str) -> int:
    return d.get(key, 0)

# EAFP 适用场景：
# - 大多数情况下 key 存在（避免两次查找）
# - 竞态条件（TOCTOU）：检查和使用之间状态可能改变
# LBYL 适用场景：
# - 异常代价高（如资源操作）
# - 大多数情况下 key 不存在（异常路径频繁执行会降低性能）
```

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| `except:` (bare except) | 捕获 SystemExit/KeyboardInterrupt | 指定异常类型 |
| `except Exception` 无日志 | 静默吞没错误 | 至少 `logger.exception()` |
| `finally` 中 `return` | 吞没未处理异常 | 禁止在 finally 中 return |
| 循环变量绑定异常 | 循环结束后变量仍存在 | 理解变量作用域 |
| `raise from None` 滥用 | 丢失原始异常上下文 | 仅当原始异常无意义时使用 |
| 自定义异常继承 BaseException | 无法被 `except Exception` 捕获 | 继承 `Exception` |
