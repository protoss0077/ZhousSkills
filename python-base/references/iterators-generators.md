# 迭代器与生成器 (Iterators & Generators)

> 对标 Python 官方文档：https://docs.python.org/3/reference/expressions.html
> 适用版本：Python 3.11+

迭代器协议是 Python 中 for 循环、`list()`、`sum()` 等所有序列操作的底层机制。掌握它，才能写出高效、优雅的数据处理代码。

---

## 1. 迭代器协议

> 官方文档：[Iterator Types](https://docs.python.org/3/library/stdtypes.html#iterator-types)

迭代器协议只需两个方法：

- `__iter__()`：返回迭代器自身
- `__next__()`：返回下一个值，耗尽时抛 `StopIteration`

```python
from typing import Iterator

class Countdown:
    """从 n 倒数到 1 的迭代器"""

    def __init__(self, n: int) -> None:
        self._n = n
        self._current = n

    def __iter__(self) -> "Countdown":
        return self

    def __next__(self) -> int:
        if self._current <= 0:
            raise StopIteration
        self._current -= 1
        return self._current + 1

# ✅ 手动迭代
it = Countdown(3)
print(next(it))  # 3
print(next(it))  # 2
print(next(it))  # 1
# print(next(it))  # StopIteration

# ✅ for 循环自动处理 StopIteration
for x in Countdown(3):
    print(x)  # 3, 2, 1
```

### 可迭代对象 vs 迭代器 vs 生成器

```python
# 三者关系：
# Iterable（可迭代对象）: 有 __iter__()，如 list, str, dict
# Iterator（迭代器）:     有 __iter__() + __next__()，如 iter(list)
# Generator（生成器）:    一种特殊的迭代器，由生成器函数或生成器表达式创建

from collections.abc import Iterable, Iterator

data = [1, 2, 3]
print(isinstance(data, Iterable))    # True — list 是可迭代对象
print(isinstance(data, Iterator))    # False — list 不是迭代器

it = iter(data)
print(isinstance(it, Iterator))      # True — iter() 返回迭代器
print(isinstance(it, Iterable))      # True — 迭代器也是可迭代对象
```

---

## 2. 生成器函数与 yield

```python
from typing import Generator

# ✅ 生成器函数：使用 yield 而非 return 全部结果
def fibonacci(limit: int) -> Generator[int, None, None]:
    """生成不超过 limit 的斐波那契数列"""
    a, b = 0, 1
    while a <= limit:
        yield a
        a, b = b, a + b

# 惰性求值：不会一次性计算所有值
for x in fibonacci(20):
    print(x)  # 0, 1, 1, 2, 3, 5, 8, 13

# ✅ 内存对比
import sys

def make_list(n: int) -> list[int]:
    return list(range(n))  # 立即分配 n 个 int 的内存

def make_gen(n: int) -> Generator[int, None, None]:
    yield from range(n)    # 几乎不占内存

print(sys.getsizeof(make_list(1000000)))  # ~8MB
print(sys.getsizeof(make_gen(1000000)))   # ~200 bytes（生成器对象本身）
```

### 生成器的关键特性：单次消费

```python
gen = fibonacci(10)

# ✅ 第一次消费
result1 = list(gen)
print(result1)  # [0, 1, 1, 2, 3, 5, 8]

# ❌ 陷阱：生成器耗尽后不会重置
result2 = list(gen)
print(result2)  # [] — 空的！

# ✅ 修复：重新创建生成器
gen2 = fibonacci(10)
result2 = list(gen2)
```

---

## 3. `yield from` 委托

```python
from typing import Generator

# ✅ yield from 委托给子生成器，扁平化嵌套结构
def flatten(nested: list) -> Generator[int, None, None]:
    for item in nested:
        if isinstance(item, list):
            yield from flatten(item)  # 委托递归
        else:
            yield item

data = [1, [2, 3], [[4, 5], 6], 7]
print(list(flatten(data)))  # [1, 2, 3, 4, 5, 6, 7]

# ✅ yield from 也用于构建协程管道
def accumulator() -> Generator[float, float, float]:
    total = 0.0
    count = 0
    while True:
        value = yield total  # 接收 send 的值
        if value is None:
            break
        total += value
        count += 1
    return total  # StopIteration.value

# ❌ 错误：手动转发 send — 冗长易错
# ✅ 正确：yield from 自动转发 send/throw/close
def delegator() -> Generator[float, float, None]:
    result = yield from accumulator()
    print(f"Total: {result}")
```

---

## 4. 生成器表达式

```python
# ✅ 生成器表达式：圆括号，惰性求值
squares_gen = (x ** 2 for x in range(1000000))  # 几乎不占内存
squares_list = [x ** 2 for x in range(1000000)]  # ~8MB

# ✅ 适合传给聚合函数
total = sum(x ** 2 for x in range(100))  # 无需额外括号
max_val = max(x ** 2 for x in range(100))

# ✅ 条件生成器
even_squares = (x ** 2 for x in range(100) if x % 2 == 0)

# ✅ 链式生成器：管道式数据处理
def read_lines(filepath: str) -> Generator[str, None, None]:
    with open(filepath) as f:
        yield from f

def strip_comments(lines: Generator[str, None, None]) -> Generator[str, None, None]:
    for line in lines:
        stripped = line.split("#")[0].strip()
        if stripped:
            yield stripped

def to_upper(lines: Generator[str, None, None]) -> Generator[str, None, None]:
    for line in lines:
        yield line.upper()

# 惰性管道：数据按需流动，内存恒定
# pipeline = to_upper(strip_comments(read_lines("data.txt")))
```

---

## 5. 生成器作为协程

```python
from typing import Generator

# ✅ 使用 send() 向生成器发送数据
def running_average() -> Generator[float, float, None]:
    """接收 send 的值，产出当前平均值"""
    total = 0.0
    count = 0
    while True:
        value = yield total / count if count else 0.0
        if value is None:
            break
        total += value
        count += 1

avg = running_average()
next(avg)             # 启动生成器（必须调用一次 next）
print(avg.send(10))   # 10.0
print(avg.send(20))   # 15.0
print(avg.send(30))   # 20.0
avg.close()           # 在 yield 处抛 GeneratorExit

# ✅ throw()：向生成器抛异常
def guarded() -> Generator[str, None, None]:
    while True:
        try:
            value = yield "waiting"
        except ValueError as e:
            yield f"caught: {e}"

g = guarded()
next(g)                    # "waiting"
print(g.send("hello"))     # "waiting"
print(g.throw(ValueError, "bad"))  # "caught: bad"

# ✅ close() 方法：在 yield 处抛 GeneratorExit
# 生成器应捕获或不捕获，但不能 yield 新值
```

---

## 6. itertools 深度模式

```python
import itertools
from typing import Iterable, Iterator, TypeVar

T = TypeVar("T")

# ✅ 批量处理（grouper 模式）
def batched(iterable: Iterable[T], n: int) -> Iterator[tuple[T, ...]]:
    """将可迭代对象分组成 n 个元素的元组"""
    it = iter(iterable)
    while batch := tuple(itertools.islice(it, n)):
        yield batch

print(list(batched(range(10), 3)))
# [(0, 1, 2), (3, 4, 5), (6, 7, 8), (9,)]

# ✅ 滑动窗口（Python 3.12+ 有 itertools.batched，但自定义更灵活）
def sliding_window(seq: Iterable[T], n: int) -> Iterator[tuple[T, ...]]:
    it = iter(seq)
    window = tuple(itertools.islice(it, n))
    if len(window) < n:
        return
    yield window
    for item in it:
        window = window[1:] + (item,)
        yield window

print(list(sliding_window(range(6), 3)))
# [(0, 1, 2), (1, 2, 3), (2, 3, 4), (3, 4, 5)]

# ✅ tee：创建多个独立迭代器
a, b = itertools.tee(range(5), 2)
print(list(a))  # [0, 1, 2, 3, 4]
print(list(b))  # [0, 1, 2, 3, 4] — 独立消费

# ⚠️ tee 的内存警告：如果两个迭代器消费速度差异大，
# itertools 会在内存中缓存未消费的值

# ✅ chain + chain.from_iterable
print(list(itertools.chain([1, 2], [3, 4], [5])))   # [1, 2, 3, 4, 5]
print(list(itertools.chain.from_iterable([[1,2],[3,4]])))  # [1, 2, 3, 4]

# ✅ accumulate
print(list(itertools.accumulate([1, 2, 3, 4])))       # [1, 3, 6, 10] 累计求和
print(list(itertools.accumulate([1,2,3], max)))         # [1, 2, 3] 累计最大值
```

---

## 7. 惰性求值与内存效率

```python
# ❌ 错误：一次性加载整个文件到内存
def process_file_bad(path: str) -> list[str]:
    with open(path) as f:
        lines = f.readlines()  # 全部读入内存
    return [line.strip().upper() for line in lines]

# ✅ 正确：逐行惰性处理
def process_file_good(path: str) -> Generator[str, None, None]:
    with open(path) as f:
        for line in f:          # 文件对象本身就是迭代器
            yield line.strip().upper()

# ✅ 使用 itertools.islice 跳过前 n 行
def skip_header(path: str, n: int = 1) -> Generator[str, None, None]:
    with open(path) as f:
        yield from itertools.islice(f, n, None)

# ✅ 大数据集处理模板：生成器链
def extract(file_path: str) -> Generator[str, None, None]:
    with open(file_path) as f:
        yield from (line.strip() for line in f if line.strip())

def transform(lines: Iterable[str]) -> Generator[dict, None, None]:
    for line in lines:
        parts = line.split(",")
        if len(parts) >= 2:
            yield {"key": parts[0], "value": parts[1]}

def load(records: Iterable[dict]) -> None:
    for record in records:
        print(f"Loading: {record}")  # 模拟写入数据库

# pipeline: extract → transform → load
# load(transform(extract("data.csv")))  # 内存恒定 O(1)
```

---

## 常见陷阱汇总

| 陷阱 | 原因 | 修复 |
|---|---|---|
| 重复消费生成器 | 生成器是单次消费的 | 重新创建生成器或用 `itertools.tee` |
| 修改正在迭代的列表 | 迭代器跳过/重复元素 | 遍历副本 `for x in lst[:]` 或列表推导 |
| `for x in gen: for y in gen` | 内层循环耗尽外层 | 使用 `itertools.tee` 创建独立副本 |
| 生成器中 `return value` | 值通过 `StopIteration.value` 返回，不直观 | 理解 `yield from` 接收该值 |
| 无限生成器无终止条件 | 导致 `list(gen)` 卡死 | 配合 `islice` 使用或设置退出条件 |
| 迭代器耗尽后无提示 | `next()` 抛 `StopIteration` | 使用 `next(it, default)` 提供默认值 |
