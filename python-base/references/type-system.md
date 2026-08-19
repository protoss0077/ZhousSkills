# Python 类型系统完全指南

> 对标 Python 官方文档：https://docs.python.org/3/library/typing.html
> 参考规范：https://typing.python.org/en/latest/spec/index.html
> 适用版本：Python 3.11+

---

## 1. 基础类型注解

Python 3.11+ 支持使用 `X | Y` 替代 `Union[X, Y]`，推荐使用新语法。

```python
# ✅ 正确：Python 3.10+ 联合类型语法
def find_user(user_id: int | str) -> dict[str, Any] | None:
    ...

# ❌ 错误：旧式写法（仍可用但不推荐）
from typing import Union, Optional
def find_user_old(user_id: Union[int, str]) -> Optional[dict[str, Any]]:
    ...
```

### collections.abc 类型选型指南

| 场景 | 推荐类型 | 说明 |
|------|----------|------|
| 只读序列 | `Sequence[T]` | 接受 list, tuple 等 |
| 可变序列 | `MutableSequence[T]` | 需要 append/extend 时 |
| 只读映射 | `Mapping[K, V]` | 参数为字典但不修改时 |
| 可变映射 | `MutableMapping[K, V]` | 需要修改字典时 |
| 可迭代 | `Iterable[T]` | 只需遍历时 |
| 迭代器 | `Iterator[T]` | 需要 next() 时 |

```python
# ✅ 正确：参数用抽象类型，返回值用具体类型
from collections.abc import Sequence, Mapping, Iterable

def process(items: Sequence[str]) -> list[str]:
    """接受任何序列，返回 list"""
    return [x.upper() for x in items]

def merge(base: Mapping[str, int], extra: Mapping[str, int]) -> dict[str, int]:
    """参数只读用 Mapping，返回可变用 dict"""
    return {**base, **extra}

# ❌ 错误：参数类型过窄，限制了调用者
def process_bad(items: list[str]) -> list[str]:
    """传入 tuple 会报错，太严格了"""
    return [x.upper() for x in items]
```

---

## 2. PEP 695 类型参数语法（Python 3.12+）

Python 3.12 引入了全新的类型参数语法，简化泛型定义。

### 2.1 类型别名语句

```python
# ✅ 正确：PEP 695 类型别名（Python 3.12+）
type Point = tuple[float, float]
type Vector = list[float]
type JsonValue = str | int | float | bool | None | list[JsonValue] | dict[str, JsonValue]

# 泛型类型别名
type Matrix[T: float] = list[list[T]]

def scale(scalar: float, vector: Vector) -> Vector:
    return [scalar * x for x in vector]
```

```python
# ❌ 错误：旧式类型别名（3.12 前可用但不推荐）
from typing import TypeAlias
Vector: TypeAlias = list[float]  # 冗长
```

### 2.2 泛型函数与泛型类

```python
# ✅ 正确：PEP 695 泛型函数语法
def first[T](items: Sequence[T]) -> T:
    return items[0]

def pair[A, B](a: A, b: B) -> tuple[A, B]:
    return (a, b)

# ✅ 正确：PEP 695 泛型类语法
class Stack[T]:
    def __init__(self) -> None:
        self._items: list[T] = []

    def push(self, item: T) -> None:
        self._items.append(item)

    def pop(self) -> T:
        return self._items.pop()

# 带约束的类型参数
def sort_by_key[T, K: int | str](
    items: list[T], key_fn: Callable[[T], K]
) -> list[T]:
    return sorted(items, key=key_fn)
```

```python
# ❌ 避免：旧式 TypeVar + Generic（兼容 3.11 时用）
from typing import TypeVar, Generic
T = TypeVar('T')

class StackOld(Generic[T]):
    ...  # 冗长，但仍可用于需要兼容 3.11 的项目
```

---

## 3. TypeVar 详解：bound、constraint、方差

### 3.1 bound 与 constraint

```python
from typing import TypeVar

# bound: T 必须是 Comparable 的子类
T_co = TypeVar('T_co', bound='Comparable')

class Comparable(Protocol):
    def __lt__(self, other: Self) -> bool: ...

def find_min(items: Sequence[T_co]) -> T_co:
    return min(items)

# constraint: T 只能是 int 或 str 之一
StrOrInt = TypeVar('StrOrInt', int, str)

def concat(a: StrOrInt, b: StrOrInt) -> StrOrInt:
    if isinstance(a, str):
        return a + b  # type: ignore[return-value]
    return a + b  # type: ignore[return-value]
```

### 3.2 协变与逆变

```python
from typing import TypeVar

# 协变 (covariant): 子类关系保持方向
# Animal -> Dog, 则 Container[Animal] -> Container[Dog]
T_co = TypeVar('T_co', covariant=True)

class ReadOnlyBox(Generic[T_co]):
    def __init__(self, value: T_co) -> None:
        self._value = value

    def get(self) -> T_co:
        return self._value

# 逆变 (contravariant): 子类关系反转
# Animal -> Dog, 则 Handler[Dog] -> Handler[Animal]
T_contra = TypeVar('T_contra', contravariant=True)

class ErrorHandler(Generic[T_contra]):
    def handle(self, error: T_contra) -> None:
        print(f"Handling: {error}")
```

```python
# ❌ 常见陷阱：协变类型用于可变容器
T_co = TypeVar('T_co', covariant=True)

class BadContainer(Generic[T_co]):
    def __init__(self) -> None:
        self._items: list[T_co] = []  # mypy 报错！

    def add(self, item: T_co) -> None:
        self._items.append(item)  # ❌ 协变类型不能作为写入目标

# ✅ 正确：需要读写时用不变 (invariant) 的 TypeVar
T = TypeVar('T')  # 默认 invariant

class GoodContainer(Generic[T]):
    def __init__(self) -> None:
        self._items: list[T] = []

    def add(self, item: T) -> None:
        self._items.append(item)

    def get_all(self) -> Sequence[T]:
        return self._items
```

---

## 4. @overload 完整用法

`@overload` 用于为同一函数定义多个类型签名，帮助类型检查器精确推断返回类型。

```python
from typing import overload

# ✅ 正确：完整 overload 用法
@overload
def parse(raw: str) -> dict[str, Any]: ...

@overload
def parse(raw: bytes) -> dict[str, Any]: ...

@overload
def parse(raw: list[str]) -> list[dict[str, Any]]: ...

# 实现体：不含 @overload，签名需兼容所有重载
def parse(raw: str | bytes | list[str]) -> dict[str, Any] | list[dict[str, Any]]:
    if isinstance(raw, bytes):
        raw = raw.decode('utf-8')
    if isinstance(raw, str):
        import json
        return json.loads(raw)
    return [json.loads(s) for s in raw]

# 类型检查器能精确推断：
result: dict[str, Any] = parse('{"key": "value"}')
results: list[dict[str, Any]] = parse(['{"a":1}', '{"b":2}'])
```

```python
# ❌ 常见陷阱：overload 顺序不当
@overload
def process(x: object) -> str: ...  # object 太宽泛，会遮蔽后续重载

@overload
def process(x: int) -> int: ...  # 永远不会被匹配到！

# ✅ 正确：具体类型放前面，宽泛类型放后面
@overload
def process(x: int) -> int: ...

@overload
def process(x: str) -> str: ...

@overload
def process(x: object) -> str: ...
```

---

## 5. 特殊类型：Final、ClassVar、Literal、Annotated

```python
from typing import Final, ClassVar, Literal, Annotated

# Final: 常量，不可重新赋值
MAX_RETRIES: Final = 3
DEFAULT_TIMEOUT: Final[float] = 30.0

# ❌ 错误：Final 变量被重新赋值
# MAX_RETRIES = 5  # mypy 报错

# ClassVar: 类变量，不属于实例
class Connection:
    pool_size: ClassVar[int] = 10  # 类变量
    default_host: ClassVar[str] = "localhost"

    def __init__(self, host: str) -> None:
        self.host = host  # 实例变量 ✅

    # ❌ 错误：不能给 ClassVar 赋实例值
    # self.pool_size = 20  # mypy 报错

# Literal: 精确字面量类型
Mode = Literal["r", "w", "a", "rb", "wb"]

def open_file(path: str, mode: Mode) -> None:
    ...

# open_file("test.txt", "x")  # ❌ mypy 报错："x" 不在 Mode 中

# Annotated: 附加元数据（PEP 593）
from annotated_types import Gt, Lt, MaxLen

UserId = Annotated[int, Gt(0)]
Username = Annotated[str, MaxLen(32)]
Percentage = Annotated[float, Gt(0.0), Lt(100.0)]

def create_user(name: Username, age: Annotated[int, Gt(0)]) -> UserId:
    ...
```

---

## 6. 类型守卫：TypeGuard 与 TypeIs（PEP 742）

```python
from typing import TypeGuard, TypeIs

class Image:
    width: int
    height: int

class Video:
    duration: float
    fps: int

# TypeGuard: 缩窄类型（不保留原始类型信息）
def is_image(obj: Image | Video) -> TypeGuard[Image]:
    return hasattr(obj, 'width') and hasattr(obj, 'height')

# TypeIs (PEP 742): 双向缩窄，更精确
def is_video(obj: Image | Video) -> TypeIs[Video]:
    return hasattr(obj, 'duration')

def process_media(media: Image | Video) -> None:
    if is_video(media):
        # media 被缩窄为 Video ✅
        print(f"Duration: {media.duration}")
    else:
        # media 被缩窄为 Image ✅（TypeIs 支持 else 分支缩窄）
        print(f"Size: {media.width}x{media.height}")
```

```python
# ❌ 常见陷阱：TypeGuard 不缩窄 else 分支
def is_str_bad(x: int | str) -> TypeGuard[str]:
    return isinstance(x, str)

def test_bad(x: int | str) -> None:
    if is_str_bad(x):
        print(x.upper())  # x 是 str ✅
    else:
        # x 仍然是 int | str！TypeGuard 不缩窄 else 分支
        print(x + 1)  # ❌ mypy 报错

# ✅ 用 TypeIs 解决双向缩窄
def is_str_good(x: int | str) -> TypeIs[str]:
    return isinstance(x, str)

def test_good(x: int | str) -> None:
    if is_str_good(x):
        print(x.upper())  # x 是 str ✅
    else:
        print(x + 1)  # x 是 int ✅
```

---

## 7. Never 与 NoReturn

```python
from typing import Never, NoReturn

# NoReturn: 函数永不返回（抛异常或无限循环）
def abort(msg: str) -> NoReturn:
    raise RuntimeError(msg)

def serve_forever() -> NoReturn:
    while True:
        handle_request()

# Never: 不可能存在的值类型（更通用）
def handle_all_modes(mode: Literal["read", "write"]) -> str:
    if mode == "read":
        return "reading"
    elif mode == "write":
        return "writing"
    else:
        # mode 此处类型为 Never，穷尽检查
        raise AssertionError(f"Unexpected mode: {mode}")

# Never 用于标记不可能到达的代码路径
def assert_never_example(x: int | str) -> None:
    if isinstance(x, int):
        pass
    elif isinstance(x, str):
        pass
    else:
        # x 此处是 Never
        _exhausted: Never = x  # ✅ 验证穷尽性
```

---

## 8. 泛型 dataclass 与泛型 Protocol

### 8.1 泛型 dataclass

```python
from dataclasses import dataclass

# ✅ 正确：PEP 695 泛型 dataclass（Python 3.12+）
@dataclass
class Response[T]:
    data: T
    status: int = 200
    message: str = "OK"

# ✅ 兼容 3.11 的写法
from typing import Generic, TypeVar
T = TypeVar('T')

@dataclass
class ResponseOld(Generic[T]):
    data: T
    status: int = 200

# 使用
str_resp: Response[str] = Response(data="hello")
int_resp: Response[int] = Response(data=42)
```

```python
# ❌ 常见陷阱：Generic + dataclass 字段顺序
from typing import Generic, TypeVar
from dataclasses import dataclass

T = TypeVar('T')

@dataclass
class Bad(Generic[T]):
    value: T
    default: int = 0
    extra: T  # ❌ 有默认值的字段后面不能有无默认值的字段

# ✅ 正确：重新排列字段
@dataclass
class Good(Generic[T]):
    value: T
    extra: T
    default: int = 0
```

### 8.2 泛型 Protocol

```python
from typing import Protocol, Generic

# 泛型 Protocol：定义带类型参数的接口
class Repository[T](Protocol):
    def find_by_id(self, id: int) -> T | None: ...
    def save(self, entity: T) -> None: ...
    def delete(self, id: int) -> bool: ...

@dataclass
class User:
    name: str
    email: str

# UserRepo 隐式实现 Repository[User]，无需继承
class UserRepo:
    def __init__(self) -> None:
        self._store: dict[int, User] = {}

    def find_by_id(self, id: int) -> User | None:
        return self._store.get(id)

    def save(self, entity: User) -> None:
        self._store[id(entity)] = entity

    def delete(self, id: int) -> bool:
        return self._store.pop(id, None) is not None

def bulk_save[T](repo: Repository[T], items: list[T]) -> None:
    """接受任何 Repository 实现"""
    for item in items:
        repo.save(item)
```

---

## 9. mypy strict 模式最佳实践

```toml
# pyproject.toml - 推荐的严格配置
[tool.mypy]
python_version = "3.11"
strict = true               # 开启所有严格检查
warn_return_any = true      # 返回 Any 时警告
warn_unused_configs = true  # 未使用的配置警告
disallow_any_generics = false  # 渐进式：先关闭，逐步收紧

# 渐进式迁移：对旧代码放宽要求
[[tool.mypy.overrides]]
module = "legacy_module.*"
disallow_untyped_defs = false
check_untyped_defs = true

# 第三方库无类型存根
[[tool.mypy.overrides]]
module = ["untyped_lib", "another_lib.*"]
ignore_missing_imports = true
```

### 渐进式迁移策略

```python
# 阶段 1：先加类型注解，不启用 strict
def process(data):  # 无注解但能工作
    ...

# 阶段 2：逐步添加注解
def process(data: dict[str, Any]) -> list[str]:
    ...

# 阶段 3：替换 Any 为精确类型
def process(data: Mapping[str, JsonValue]) -> list[str]:
    ...

# 阶段 4：开启 strict 模式，消除所有 Any
```

---

## 10. 常见陷阱汇总

### 10.1 运行时注解不存在

```python
# ❌ 陷阱：运行时访问注解会出错（Python 3.11 无 __future__ 时）
from __future__ import annotations  # 注解变为字符串

def foo(x: SomeUndefinedType) -> None:  # 不会报错！注解不立即求值
    ...

# ✅ 如果需要在运行时访问注解
import typing
hints = typing.get_type_hints(foo)  # 正确方式获取注解
```

### 10.2 泛型与 isinstance 不兼容

```python
# ❌ 错误：不能对泛型做 isinstance 检查
# if isinstance(x, list[int]):  # TypeError!

# ✅ 正确：检查非参数化类型 + 手动验证元素
def is_int_list(x: object) -> TypeGuard[list[int]]:
    return isinstance(x, list) and all(isinstance(i, int) for i in x)
```

### 10.3 协变/逆变搞混

```python
# ❌ 陷阱：在可变容器中用协变 TypeVar
class BadList(Generic[T_co]):  # T_co 是协变的
    def append(self, item: T_co) -> None: ...  # ❌ 不能写！

# 规则速记：
# - 只输出（返回值、只读属性）→ 协变 T_co
# - 只输入（方法参数）       → 逆变 T_contra
# - 既输入又输出             → 不变 T（默认）
```
