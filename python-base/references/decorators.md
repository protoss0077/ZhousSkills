# 装饰器模式 (Decorators)

> 适用版本：Python 3.11+

装饰器是 Python 中最强大的设计模式之一。本质是**高阶函数**——接受函数、返回函数。掌握装饰器，才能写出干净、可复用的横切关注点代码。

---

## 1. 装饰器本质：高阶函数

```python
import time
from typing import Callable, Any

# ✅ 最简装饰器模板
def timer(func: Callable) -> Callable:
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        start = time.perf_counter()
        result = func(*args, **kwargs)
        elapsed = time.perf_counter() - start
        print(f"{func.__name__} took {elapsed:.4f}s")
        return result
    return wrapper

@timer
def slow_function(n: int) -> int:
    return sum(range(n))

print(slow_function(10_000_000))  # 显示耗时 + 返回结果
```

### 装饰器等价关系

```python
# 这两种写法完全等价：
@decorator
def func(): ...

def func(): ...
func = decorator(func)
```

---

## 2. `functools.wraps` 必须使用

```python
import functools
from typing import Callable, Any

# ❌ 错误：丢失原函数元信息（__name__、__doc__、__module__ 等）
def bad_decorator(func: Callable) -> Callable:
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        return func(*args, **kwargs)
    return wrapper

@bad_decorator
def greet(name: str) -> str:
    """Say hello"""
    return f"Hello, {name}"

print(greet.__name__)  # "wrapper" — 不是 "greet"！
print(greet.__doc__)   # None — 文档字符串丢失！

# ✅ 正确：始终使用 functools.wraps
def good_decorator(func: Callable) -> Callable:
    @functools.wraps(func)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        return func(*args, **kwargs)
    return wrapper

@good_decorator
def greet2(name: str) -> str:
    """Say hello"""
    return f"Hello, {name}"

print(greet2.__name__)  # "greet2" — 正确
print(greet2.__doc__)   # "Say hello" — 正确
```

> **规则**：**所有**装饰器的内层函数都必须用 `@functools.wraps(func)`。没有例外。

---

## 3. 带参数的装饰器（装饰器工厂）

```python
import functools
from typing import Callable, Any

# ✅ 三层嵌套：装饰器工厂 → 装饰器 → wrapper
def retry(max_attempts: int = 3, delay: float = 0.1):
    """可配置的重试装饰器"""
    def decorator(func: Callable) -> Callable:
        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            last_exception: Exception | None = None
            for attempt in range(1, max_attempts + 1):
                try:
                    return func(*args, **kwargs)
                except Exception as e:
                    last_exception = e
                    if attempt < max_attempts:
                        time.sleep(delay)
            raise last_exception  # type: ignore[misc]
        return wrapper
    return decorator

@retry(max_attempts=5, delay=0.5)
def fetch_data(url: str) -> dict:
    import urllib.request
    with urllib.request.urlopen(url) as response:
        return {"status": response.status}

# ✅ 无参数时可省略括号（装饰器本身就是接受函数的函数）
@retry
def quick_retry(): ...
```

---

## 4. 类装饰器

```python
import functools
from typing import Callable, Any

# ✅ 用类实现装饰器（利用 __call__）
class CountCalls:
    """统计函数被调用的次数"""

    def __init__(self, func: Callable) -> None:
        functools.update_wrapper(self, func)  # 复制元信息到实例
        self._func = func
        self._count = 0

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        self._count += 1
        return self._func(*args, **kwargs)

    @property
    def count(self) -> int:
        return self._count

@CountCalls
def say_hello() -> str:
    return "hello"

say_hello()
say_hello()
print(say_hello.count)  # 3
```

---

## 5. 装饰器叠加顺序

```python
import functools
from typing import Callable, Any

def bold(func: Callable) -> Callable:
    @functools.wraps(func)
    def wrapper(*args: Any, **kwargs: Any) -> str:
        return f"<b>{func(*args, **kwargs)}</b>"
    return wrapper

def italic(func: Callable) -> Callable:
    @functools.wraps(func)
    def wrapper(*args: Any, **kwargs: Any) -> str:
        return f"<i>{func(*args, **kwargs)}</i>"
    return wrapper

# ✅ 装饰器从下到上应用（closest to function first）
# 等价于：greeting = bold(italic(greeting))
@bold
@italic
def greeting(name: str) -> str:
    return f"Hello, {name}"

print(greeting("Alice"))  # <b><i>Hello, Alice</i></b>
# italic 先包（内层），bold 后包（外层）

# 应用顺序：
# greeting("Alice")
#   → bold 的 wrapper 被调用
#     → 调用 italic 的 wrapper
#       → 调用原始 greeting("Alice") → "Hello, Alice"
#       → italic 返回 "<i>Hello, Alice</i>"
#     → bold 返回 "<b><i>Hello, Alice</i></b>"
```

---

## 6. 装饰器中的类型注解保持

```python
import functools
from typing import Callable, Any, ParamSpec, TypeVar

P = ParamSpec("P")
R = TypeVar("R")

# ✅ Python 3.10+ 使用 ParamSpec 保持类型信息
def validated(func: Callable[P, R]) -> Callable[P, R]:
    @functools.wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        # 可在此添加参数验证逻辑
        return func(*args, **kwargs)
    return wrapper

@validated
def add(a: int, b: int) -> int:
    return a + b

# 类型检查器能正确推断：add(1, 2) -> int
# IDE 也能正确显示参数提示

# ❌ 不用 ParamSpec 时，类型检查器只能看到 (*args, **kwargs) -> Any
```

---

## 7. 常见装饰器模式

### 7.1 cache 装饰器

```python
import functools

# ✅ 内置缓存装饰器（LRU Cache）
@functools.lru_cache(maxsize=256)
def fib(n: int) -> int:
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(100))  # 354224848179261915075 — 毫秒级

# Python 3.9+ 可用 @functools.cache（无大小限制）
@functools.cache
def expensive(n: int) -> int:
    return sum(range(n))
```

### 7.2 retry 装饰器（生产级）

```python
import functools
import time
import random
from typing import Callable, TypeVar, Any

T = TypeVar("T")

def retry_with_backoff(
    max_attempts: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 60.0,
    exceptions: tuple[type[Exception], ...] = (Exception,),
) -> Callable[[Callable[..., T]], Callable[..., T]]:
    """指数退避重试"""
    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> T:
            for attempt in range(max_attempts):
                try:
                    return func(*args, **kwargs)
                except exceptions as e:
                    if attempt == max_attempts - 1:
                        raise
                    delay = min(base_delay * (2 ** attempt), max_delay)
                    jitter = random.uniform(0, delay * 0.1)
                    time.sleep(delay + jitter)
            raise RuntimeError("unreachable")
        return wrapper
    return decorator
```

### 7.3 singleton 装饰器

```python
import functools
from typing import Callable, Any

def singleton(cls: type) -> Callable[..., Any]:
    """将类装饰为单例"""
    instances: dict[type, Any] = {}

    @functools.wraps(cls, updated=[])
    def get_instance(*args: Any, **kwargs: Any) -> Any:
        if cls not in instances:
            instances[cls] = cls(*args, **kwargs)
        return instances[cls]
    return get_instance

@singleton
class Database:
    def __init__(self, dsn: str) -> None:
        self.dsn = dsn

a = Database("postgres://localhost")
b = Database("postgres://localhost")
print(a is b)  # True
```

### 7.4 timeout 装饰器（信号方式）

```python
import functools
import signal
from typing import Callable, TypeVar, Any

T = TypeVar("T")

def timeout(seconds: int) -> Callable[[Callable[..., T]], Callable[..., T]]:
    """仅适用于 Unix 系统，且只能在主线程中使用"""
    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> T:
            def handler(signum: int, frame: Any) -> None:
                raise TimeoutError(f"{func.__name__} timed out after {seconds}s")
            old = signal.signal(signal.SIGALRM, handler)
            signal.alarm(seconds)
            try:
                return func(*args, **kwargs)
            finally:
                signal.alarm(0)
                signal.signal(signal.SIGALRM, old)
        return wrapper
    return decorator
```

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| 忘记 `functools.wraps` | 丢失 `__name__`、`__doc__`、类型注解 | 始终使用 `@functools.wraps(func)` |
| 闭包变量绑定错误 | 循环中装饰器共享变量 | 使用工厂函数或默认参数捕获 |
| 装饰器参数默认值可变 | `def deco(items=[])` 共享引用 | 用 `None` 哨兵 |
| 类装饰器忘记 `update_wrapper` | 类型检查器和 IDE 失效 | `functools.update_wrapper(self, func)` |
| 装饰器叠加顺序错误 | 执行顺序与声明顺序相反 | 记住：从下到上应用 |
| `wraps` 无法完全保持签名 | 参数变成 `*args, **kwargs` | 使用 `ParamSpec` 或 `decorator` 库 |
