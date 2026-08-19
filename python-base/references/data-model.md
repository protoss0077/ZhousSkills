# Python 数据模型 (Data Model)

> 对标 Python 官方文档：https://docs.python.org/3/reference/datamodel.html
> 适用版本：Python 3.11+

Python 数据模型是语言的核心协议框架。理解它，才能写出"Pythonic"的代码。

---

## 1. 对象、值与类型

> 官方文档：[3.1. Objects, values and types](https://docs.python.org/3/reference/datamodel.html#objects-values-and-types)

Python 中**一切皆对象**。每个对象有三个核心属性：

- **identity**（`id()`）：创建后永不改变，可理解为内存地址
- **type**（`type()`）：决定对象支持的操作，永不改变
- **value**：部分对象可变（mutable），部分不可变（immutable）

### 可变 vs 不可变

| 不可变 (Immutable) | 可变 (Mutable) |
|---|---|
| `int`, `float`, `str`, `tuple`, `frozenset`, `bytes` | `list`, `dict`, `set`, `bytearray` |

```python
# ❌ 错误：误以为字符串原地修改
s = "hello"
s[0] = "H"  # TypeError: 'str' does not support item assignment

# ✅ 正确：字符串不可变，创建新对象
s = "hello"
s = "H" + s[1:]  # "Hello" — 新对象
```

```python
# ❌ 陷阱：默认参数使用可变对象
def append(item: str, target: list = []) -> list:
    target.append(item)
    return target

print(append("a"))  # ['a']
print(append("b"))  # ['a', 'b'] — 不是 ['b']！

# ✅ 正确：使用 None 哨兵
def append(item: str, target: list | None = None) -> list:
    if target is None:
        target = []
    target.append(item)
    return target
```

### identity 比较 vs 值比较

```python
# ✅ 使用 is 比较 identity（常用于 None 检查）
if value is None:
    ...

# ✅ 使用 == 比较值
if value == 42:
    ...

# ❌ 错误：用 == 检查 None
if value == None:  # 违反 PEP 8 E711
    ...
```

---

## 2. 魔术方法完整协议

### 2.1 `__init__` vs `__new__`

```python
class Singleton:
    _instance: type | None = None

    def __new__(cls, *args, **kwargs) -> "Singleton":
        # __new__ 负责创建对象（分配内存）
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self, value: int = 0) -> None:
        # __init__ 负责初始化对象（设置属性）
        self.value = value

a = Singleton(1)
b = Singleton(2)
print(a is b)        # True — 同一对象
print(b.value)       # 2 — __init__ 每次都会执行
```

> **经验法则**：99% 的场景只需 `__init__`。仅在需要控制对象创建（如单例、不可变类型子类化）时才用 `__new__`。

### 2.2 `__repr__` vs `__str__`

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: float
    y: float

    def __repr__(self) -> str:
        # 面向开发者：无歧义、可用于调试，尽量能 eval 还原
        return f"Point(x={self.x!r}, y={self.y!r})"

    def __str__(self) -> str:
        # 面向用户：可读性优先
        return f"({self.x}, {self.y})"

p = Point(1.0, 2.0)
print(repr(p))  # Point(x=1.0, y=2.0)
print(str(p))   # (1.0, 2.0)
print(p)        # (1.0, 2.0) — print 调用 __str__
```

> **规则**：`__repr__` 必须实现，`__str__` 可选（未定义时回退到 `__repr__`）。

### 2.3 比较协议：`__eq__`、`__hash__`、`__lt__` 等

```python
from functools import total_ordering

# ✅ 正确：定义 __eq__ 时必须同时定义 __hash__
@total_ordering
class Temperature:
    def __init__(self, celsius: float) -> None:
        self._celsius = celsius

    @property
    def celsius(self) -> float:
        return self._celsius

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Temperature):
            return NotImplemented
        return self._celsius == other._celsius

    def __hash__(self) -> int:
        return hash(self._celsius)

    def __lt__(self, other: object) -> bool:
        if not isinstance(other, Temperature):
            return NotImplemented
        return self._celsius < other._celsius

# ❌ 陷阱：只定义 __eq__ 不定义 __hash__
class BadHash:
    def __init__(self, v: int) -> None:
        self.v = v
    def __eq__(self, other: object) -> bool:
        if not isinstance(other, BadHash):
            return NotImplemented
        return self.v == other.v
    # __hash__ 被隐式设为 None → 对象不可哈希！

# set.add(BadHash(1))  # TypeError: unhashable type
```

> **PEP 8 要点**：比较方法应返回 `NotImplemented`（而非抛异常或返回 False），让解释器尝试反向操作。

---

## 3. 容器协议

实现容器协议的对象可以像内置 `list`/`dict` 一样使用。

```python
from typing import Any, Iterator

class FiniteRange:
    """不可变整数范围容器"""

    def __init__(self, start: int, stop: int) -> None:
        self._data = list(range(start, stop))

    def __len__(self) -> int:
        return len(self._data)

    def __getitem__(self, index: int | slice) -> Any:
        return self._data[index]

    def __contains__(self, item: object) -> bool:
        return item in self._data

    def __iter__(self) -> Iterator[int]:
        return iter(self._data)

    def __repr__(self) -> str:
        return f"FiniteRange({self._data[0]}, {self._data[-1] + 1})"

r = FiniteRange(0, 5)
print(len(r))    # 5
print(r[2])      # 2
print(3 in r)    # True
for x in r:      # 0 1 2 3 4
    print(x)
```

---

## 4. 上下文管理器协议

```python
import contextlib
from typing import Any

# ✅ 方式一：实现 __enter__/__exit__（类方式）
class DatabaseConnection:
    def __init__(self, dsn: str) -> None:
        self._dsn = dsn
        self._conn: Any = None

    def __enter__(self) -> "DatabaseConnection":
        self._conn = f"connected to {self._dsn}"  # 模拟连接
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc_val: BaseException | None,
        exc_tb: Any,
    ) -> bool:
        self._conn = None  # 总是清理资源
        return False  # 不吞没异常

    @property
    def conn(self) -> Any:
        return self._conn

# ✅ 方式二：@contextmanager 装饰器（函数方式，更简洁）
@contextlib.contextmanager
def temp_directory():
    import tempfile, shutil
    path = tempfile.mkdtemp()
    try:
        yield path
    finally:
        shutil.rmtree(path)
```

> **陷阱**：`__exit__` 返回 `True` 会吞没异常，几乎总是错误的。

---

## 5. 可调用协议：`__call__`

```python
from typing import Callable

# ✅ 适用场景：需要保持状态的可调用对象
class ExponentialMovingAverage:
    def __init__(self, alpha: float = 0.3) -> None:
        self._alpha = alpha
        self._value: float | None = None

    def __call__(self, new: float) -> float:
        if self._value is None:
            self._value = new
        else:
            self._value = self._alpha * new + (1 - self._alpha) * self._value
        return self._value

ema = ExponentialMovingAverage(alpha=0.5)
print(ema(10))  # 10.0
print(ema(20))  # 15.0
print(ema(30))  # 22.5

# 可像函数一样传给高阶函数
results = list(map(ema, [10, 20, 30, 40]))
```

---

## 6. 属性访问协议

```python
class LazyLoader:
    """演示 __getattr__（仅在属性不存在时触发）"""

    def __init__(self) -> None:
        self._cache: dict[str, str] = {}

    # 仅在属性查找失败时调用（fallback）
    def __getattr__(self, name: str) -> str:
        if name.startswith("load_"):
            resource = name[5:]
            return f"<loaded:{resource}>"
        raise AttributeError(
            f"{type(self).__name__!r} has no attribute {name!r}"
        )

    # ⚠️ 注意：__getattribute__ 每次属性访问都调用（包括 __getattr__ 之前）
    # 重写它极易导致无限递归！
    # def __getattribute__(self, name: str) -> Any:
    #     # 必须使用 super() 避免递归
    #     return super().__getattribute__(name)

obj = LazyLoader()
print(obj.load_db)   # <loaded:db>
# print(obj.other)    # AttributeError
```

---

## 7. 描述符协议

描述符是 `@property`、`@classmethod`、`@staticmethod` 的底层机制。

```python
from typing import Any

# ✅ 实现一个类型验证描述符
class Validated:
    def __init__(self, validator: Callable[[Any], bool], msg: str = "validation failed") -> None:
        self._validator = validator
        self._msg = msg

    def __set_name__(self, owner: type, name: str) -> None:
        self._attr = f"_{name}"

    def __get__(self, obj: Any, objtype: type | None = None) -> Any:
        if obj is None:
            return self
        return getattr(obj, self._attr, None)

    def __set__(self, obj: Any, value: Any) -> None:
        if not self._validator(value):
            raise ValueError(f"{self._attr}: {self._msg}")
        setattr(obj, self._attr, value)

class User:
    name = Validated(lambda v: isinstance(v, str) and len(v) >= 2, "name too short")
    age  = Validated(lambda v: isinstance(v, int) and 0 < v < 200, "invalid age")

    def __init__(self, name: str, age: int) -> None:
        self.name = name
        self.age  = age

# ✅ 描述符优先级：数据描述符（有 __set__）> 实例 __dict__ > 非数据描述符
u = User("Alice", 30)
# u.age = -1  # ValueError: _age: invalid age
```

### `@property` 装饰器（描述符的语法糖）

```python
class Circle:
    def __init__(self, radius: float) -> None:
        self._radius = radius

    @property
    def radius(self) -> float:
        """只读：用 property 包装内部状态"""
        return self._radius

    @radius.setter
    def radius(self, value: float) -> None:
        if value < 0:
            raise ValueError("radius must be non-negative")
        self._radius = value

    @property
    def area(self) -> float:
        import math
        return math.pi * self._radius ** 2

c = Circle(5)
print(c.area)   # 78.539...
# c.radius = -1  # ValueError
```

---

## 8. `__slots__` 内存优化

```python
import sys

class WithDict:
    def __init__(self, x: int, y: int) -> None:
        self.x = x
        self.y = y

class WithSlots:
    __slots__ = ("x", "y")

    def __init__(self, x: int, y: int) -> None:
        self.x = x
        self.y = y

a = WithDict(1, 2)
b = WithSlots(1, 2)
print(sys.getsizeof(a) + sys.getsizeof(a.__dict__))  # 较大
print(sys.getsizeof(b))                                # 约 40% 更小

# ✅ 大量实例时使用 __slots__（内存减少 40-50%，访问更快）
# ❌ 陷阱：__slots__ 阻止动态添加属性
# b.z = 3  # AttributeError
```

> **组合继承**：子类要声明 `__slots__ = ()` 避免重复创建 `__dict__`。

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| `__eq__` 无 `__hash__` | 对象不可哈希，无法放入 `set`/`dict` | 同时实现两者 |
| 描述符 `__getattribute__` 内使用 `self.x` | 无限递归 | 使用 `super().__getattribute__("x")` |
| `__repr__` 未实现 | 调试时显示无意义的内存地址 | 始终实现 `__repr__` |
| 比较方法返回 `False` 而非 `NotImplemented` | 无法触发反向操作 | 返回 `NotImplemented` |
| `__slots__` 子类忘记声明 `__slots__ = ()` | 子类重新引入 `__dict__` | 子类也要声明空 `__slots__` |
