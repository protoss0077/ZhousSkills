# 面向对象设计 (OOP Design)

> 对标 Python 官方文档：https://docs.python.org/3/tutorial/classes.html
> 适用版本：Python 3.11+

Python 支持多继承、鸭子类型、 Mixin 等丰富的 OOP 特性。本章聚焦"如何设计"，而非"语法是什么"。

---

## 1. MRO 与 C3 线性化

Python 使用 C3 线性化算法确定方法解析顺序，可通过 `ClassName.mro()` 查看。

```python
class A:
    def greet(self) -> str:
        return "A"

class B(A):
    def greet(self) -> str:
        return "B"

class C(A):
    def greet(self) -> str:
        return "C"

class D(B, C):
    pass

print(D.mro())  # [D, B, C, A, object]
print(D().greet())  # "B" — 按 MRO 找到的第一个
```

### 菱形继承的正确处理

```python
# ✅ 使用 super() 保证 C3 线性化正常工作
class Base:
    def __init__(self) -> None:
        self.value = "base"

class Left(Base):
    def __init__(self) -> None:
        super().__init__()
        self.left = True

class Right(Base):
    def __init__(self) -> None:
        super().__init__()
        self.right = True

class Diamond(Left, Right):
    def __init__(self) -> None:
        super().__init__()

d = Diamond()
print(d.value, d.left, d.right)  # base True True — Base.__init__ 只调用一次

# ❌ 错误：显式调用父类（导致 Base.__init__ 执行两次）
class BadDiamond(Left, Right):
    def __init__(self) -> None:
        Left.__init__(self)   # 调用 Base.__init__
        Right.__init__(self)  # 再次调用 Base.__init__ — 重复初始化！
```

---

## 2. 抽象基类 (ABC)

```python
from abc import ABC, abstractmethod
from typing import Protocol

# ✅ 定义接口：ABC + @abstractmethod
class Repository(ABC):
    @abstractmethod
    def save(self, entity: object) -> None:
        ...

    @abstractmethod
    def find_by_id(self, id: int) -> object | None:
        ...

    # ✅ 可以提供默认实现
    def exists(self, id: int) -> bool:
        return self.find_by_id(id) is not None

class InMemoryRepo(Repository):
    def __init__(self) -> None:
        self._store: dict[int, object] = {}

    def save(self, entity: object) -> None:
        self._store[id(entity)] = entity

    def find_by_id(self, id: int) -> object | None:
        return self._store.get(id)

# repo = Repository()  # TypeError: Can't instantiate abstract class
repo = InMemoryRepo()

# Python 3.10+ 推荐用 Protocol（结构化子类型）代替简单 ABC
class Serializable(Protocol):
    def to_dict(self) -> dict:
        ...
```

> **原则**：ABC 定义"是什么"（继承关系），Protocol 定义"能做什么"（鸭子类型）。优先用 Protocol。

---

## 3. Mixin 模式

Mixin 是**只被继承、不单独实例化**的类，为其他类添加特定能力。

```python
from typing import Any
import json

# ✅ Mixin 命名规范：以 Mixin 结尾
class JsonSerializableMixin:
    def to_json(self) -> str:
        return json.dumps(self._to_dict())

    def _to_dict(self) -> dict[str, Any]:
        return {
            k: v for k, v in self.__dict__.items()
            if not k.startswith("_")
        }

class LogMixin:
    def log(self, msg: str) -> None:
        print(f"[{type(self).__name__}] {msg}")

class User(JsonSerializableMixin, LogMixin):
    def __init__(self, name: str, email: str) -> None:
        self.name = name
        self.email = email

user = User("Alice", "alice@example.com")
print(user.to_json())  # {"name": "Alice", "email": "alice@example.com"}
user.log("created")     # [User] created
```

### Mixin 设计规则

1. 不定义 `__init__`（或用 `super().__init__()` 安全链式调用）
2. 以 `Mixin` 后缀命名
3. 依赖的属性由宿主类保证存在
4. 多个 Mixin 放在继承列表**前面**

---

## 4. 组合优于继承

```python
# ❌ 过度继承：继承链过长
class Database:
    def connect(self) -> None: ...

class LoggingDatabase(Database):
    def log_query(self) -> None: ...

class CachingLoggingDatabase(LoggingDatabase):
    def cache_result(self) -> None: ...
# 每次增加功能就加一层继承 → 难以维护

# ✅ 组合：功能模块化，灵活组装
from typing import Protocol

class ConnectionProvider(Protocol):
    def connect(self) -> None: ...

class Logger(Protocol):
    def log(self, msg: str) -> None: ...

class QueryCache:
    def __init__(self) -> None:
        self._cache: dict[str, Any] = {}

class Repository:
    def __init__(
        self,
        conn: ConnectionProvider,
        logger: Logger,
        cache: QueryCache | None = None,
    ) -> None:
        self._conn = conn
        self._logger = logger
        self._cache = cache

    def query(self, sql: str) -> Any:
        if self._cache and sql in self._cache:
            return self._cache[sql]
        self._logger.log(f"Executing: {sql}")
        # ... 执行查询
```

---

## 5. SOLID 原则在 Python 中的实践

### 单一职责 (SRP)

```python
# ❌ 一个类做两件事
class User:
    def save(self) -> None: ...      # 数据持久化
    def send_email(self) -> None: ...  # 邮件发送

# ✅ 职责分离
class User:
    def __init__(self, name: str, email: str) -> None:
        self.name = name
        self.email = email

class UserRepository:
    def save(self, user: User) -> None: ...

class EmailService:
    def send(self, user: User, message: str) -> None: ...
```

### 开闭原则 (OCP)

```python
# ✅ 对扩展开放，对修改关闭
from abc import ABC, abstractmethod

class Discount(ABC):
    @abstractmethod
    def apply(self, price: float) -> float:
        ...

class PercentageDiscount(Discount):
    def __init__(self, pct: float) -> None:
        self._pct = pct

    def apply(self, price: float) -> float:
        return price * (1 - self._pct)

class FixedDiscount(Discount):
    def __init__(self, amount: float) -> None:
        self._amount = amount

    def apply(self, price: float) -> float:
        return max(0, price - self._amount)

# 新增折扣类型无需修改现有代码
```

---

## 6. 类方法 vs 静态方法 vs 实例方法

```python
class Date:
    def __init__(self, year: int, month: int, day: int) -> None:
        self.year = year
        self.month = month
        self.day = day

    # 实例方法：第一个参数是 self
    def isoformat(self) -> str:
        return f"{self.year:04d}-{self.month:02d}-{self.day:02d}"

    # 类方法：第一个参数是 cls，常用于工厂
    @classmethod
    def from_string(cls, s: str) -> "Date":
        year, month, day = map(int, s.split("-"))
        return cls(year, month, day)

    # 静态方法：不依赖实例或类，放在类命名空间下
    @staticmethod
    def is_valid(date_str: str) -> bool:
        try:
            parts = date_str.split("-")
            return len(parts) == 3 and all(p.isdigit() for p in parts)
        except Exception:
            return False

d = Date.from_string("2024-01-15")
print(d.isoformat())       # 2024-01-15
print(Date.is_valid("2024-01-15"))  # True
```

> **选择规则**：需要访问实例 → 实例方法；需要访问/创建类 → 类方法；都不需要 → 静态方法或模块函数。

---

## 7. 类变量 vs 实例变量

```python
# ❌ 陷阱：类变量被所有实例共享
class Counter:
    count = 0  # 类变量

    def __init__(self) -> None:
        # 忘记 self.count，直接操作类变量
        Counter.count += 1

# ✅ 正确：区分类变量和实例变量
class Counter:
    _registry: list["Counter"] = []  # 类变量：所有实例共享的注册表

    def __init__(self, name: str) -> None:
        self.name = name   # 实例变量：每个实例独立
        Counter._registry.append(self)

    @classmethod
    def all_instances(cls) -> list["Counter"]:
        return cls._registry.copy()

a = Counter("a")
b = Counter("b")
print(Counter.all_instances())  # [<Counter a>, <Counter b>]
```

> **规则**：类变量只用于"所有实例共享"的场景（如注册表、常量），其他一律用实例变量。

---

## 8. dataclass 设计模式

### 基础用法

```python
from dataclasses import dataclass, field
from typing import ClassVar

@dataclass
class Product:
    name: str
    price: float
    tags: list[str] = field(default_factory=list)
    _discount: ClassVar[float] = 0.0  # ClassVar 不参与 dataclass 生成

    def discounted_price(self) -> float:
        return self.price * (1 - self._discount)

p1 = Product("Book", 29.99)
p2 = Product("Book", 29.99)
print(p1 == p2)  # True — 自动生成 __eq__
print(p1)         # Product(name='Book', price=29.99, tags=[])
```

### `__post_init__` 验证

```python
from dataclasses import dataclass, field

@dataclass
class Range:
    start: int
    stop: int
    step: int = 1
    _values: list[int] = field(init=False, repr=False)

    def __post_init__(self) -> None:
        if self.step == 0:
            raise ValueError("step cannot be zero")
        if self.start >= self.stop and self.step > 0:
            raise ValueError("empty range")
        self._values = list(range(self.start, self.stop, self.step))

r = Range(0, 10, 2)
print(r._values)  # [0, 2, 4, 6, 8]
# Range(0, 10, 0)  # ValueError: step cannot be zero
```

### frozen / slots / order 选项

```python
from dataclasses import dataclass

# ✅ frozen=True：不可变 dataclass（自动实现 __hash__）
@dataclass(frozen=True)
class Coordinate:
    x: float
    y: float

c = Coordinate(1.0, 2.0)
# c.x = 3.0  # FrozenInstanceError
print(hash(c))  # 可用于 dict/set 的 key

# ✅ slots=True（Python 3.10+）：自动生成 __slots__，节省内存
@dataclass(slots=True)
class Pixel:
    r: int
    g: int
    b: int

# ✅ order=True：自动生成 __lt__、__le__、__gt__、__ge__
@dataclass(order=True)
class Priority:
    priority: int
    name: str = field(compare=False)  # compare=False 不参与比较

items = sorted([Priority(3, "low"), Priority(1, "high"), Priority(2, "mid")])
print([p.name for p in items])  # ['high', 'mid', 'low']
```

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| 继承中使用 `Parent.__init__(self)` | 菱形继承时父类初始化两次 | 使用 `super().__init__()` |
| 类变量被意外共享 | 类变量是引用，不是拷贝 | 用 `field(default_factory=...)` |
| dataclass 字段默认值 `[]` | 所有实例共享同一列表 | `field(default_factory=list)` |
| 过度继承 | 继承链深、职责不清 | 组合、Mixin、Protocol |
| ABC 无抽象方法 | `ABC` 基类无 `@abstractmethod` 时不强制实现 | 始终配合 `@abstractmethod` |
