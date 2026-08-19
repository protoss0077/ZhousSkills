# Python 性能优化与 Profiling 完全指南

> 对标 Python 官方文档：
> - https://docs.python.org/3/library/profile.html
> - https://docs.python.org/3/library/timeit.html
> - https://docs.python.org/3/library/tracemalloc.html
> 适用版本：Python 3.11+

---

## 1. cProfile + pstats 性能分析

### 1.1 基本使用

```python
import cProfile
import pstats
import io

def slow_function() -> None:
    """模拟性能瓶颈函数"""
    total = 0
    for i in range(1_000_000):
        total += i * i
    _ = total

def caller() -> None:
    for _ in range(10):
        slow_function()

# ✅ 方式 1：编程接口
profiler = cProfile.Profile()
profiler.enable()
caller()
profiler.disable()

# 输出分析结果
stream = io.StringIO()
stats = pstats.Stats(profiler, stream=stream)
stats.sort_stats('cumulative')  # 按累计时间排序
stats.print_stats(10)           # 打印前 10 个
print(stream.getvalue())

# ✅ 方式 2：命令行（零代码侵入）
# python -m cProfile -o output.prof my_script.py
# python -m pstats output.prof
# % sort cumulative
# % stats 20

# ✅ 方式 3：装饰器
from functools import wraps
from typing import Callable, Any

def profile(func: Callable[..., Any]) -> Callable[..., Any]:
    @wraps(func)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        profiler = cProfile.Profile()
        result = profiler.runcall(func, *args, **kwargs)
        profiler.print_stats(sort='cumulative')
        return result
    return wrapper

@profile
def my_function() -> None:
    caller()
```

### 1.2 关键指标解读

```
   ncalls  tottime  percall  cumtime  percall filename:lineno(Function)
   ──────  ───────  ───────  ───────  ─────── ──────────────────────────
   10       5.231    0.523    5.231    0.523   slow.py:5(slow_function)
   │        │        │        │        │
   │        │        │        │        └─ 单次调用的累计时间（含子函数）
   │        │        │        └─ 所有调用的累计时间
   │        │        └─ 单次调用的自身时间
   │        └─ 所有调用的自身时间（不含子函数）← 关键指标！
   └─ 调用次数

# 💡 优化策略：
# - tottime 高 → 函数本身慢，需要优化内部逻辑
# - cumtime 高但 tottime 低 → 调用的子函数慢，需要深入分析子函数
```

---

## 2. timeit 微基准测试

```python
import timeit

# ✅ 方式 1：字符串形式（自动禁用 GC）
setup_code = """
data = list(range(1000))
"""
test_code = """
result = [x * 2 for x in data]
"""
elapsed = timeit.timeit(test_code, setup=setup_code, number=10000)
print(f"列表推导 x10000: {elapsed:.4f}s")

# ✅ 方式 2：函数形式（推荐，更精确）
def with_list_comp() -> list[int]:
    return [x * 2 for x in range(1000)]

def with_map() -> list[int]:
    return list(map(lambda x: x * 2, range(1000)))

def with_for_loop() -> list[int]:
    result: list[int] = []
    for x in range(1000):
        result.append(x * 2)
    return result

# 对比不同方案
for func in [with_list_comp, with_map, with_for_loop]:
    elapsed = timeit.timeit(func, number=10000)
    print(f"{func.__name__:25s}: {elapsed:.4f}s")

# ✅ 方式 3：命令行快速对比
# python -m timeit -s "data = list(range(1000))" "[x * 2 for x in data]"
# python -m timeit -s "data = list(range(1000))" "list(map(lambda x: x * 2, data))"
```

```python
# ❌ 常见陷阱：timeit 使用不当
# 陷阱 1：包含初始化时间
bad_result = timeit.timeit(
    "import json; json.loads(data)",  # 每次都 import！
    setup="data = '{\"key\": \"value\"}'",
    number=10000
)

# ✅ 正确：将 import 放到 setup
good_result = timeit.timeit(
    "json.loads(data)",
    setup="import json; data = '{\"key\": \"value\"}'",
    number=10000
)

# 陷阱 2：使用 time.time() 而不是 timeit
import time
start = time.time()
[ x for x in range(10000)]
elapsed = time.time() - start  # ❌ 精度不够，受系统调度影响
```

---

## 3. tracemalloc 内存追踪

```python
import tracemalloc
from collections import Counter

# ✅ 追踪内存分配
def analyze_memory() -> None:
    tracemalloc.start()

    # 执行目标代码
    snapshot_before = tracemalloc.take_snapshot()
    data = {f"key_{i}": list(range(1000)) for i in range(10000)}
    snapshot_after = tracemalloc.take_snapshot()

    # 对比差异
    stats = snapshot_after.compare_to(snapshot_before, 'lineno')

    print("=== Top 5 内存分配 ===")
    for stat in stats[:5]:
        print(f"  {stat}")

    # 按文件分组查看
    stats_by_file = snapshot_after.compare_to(snapshot_before, 'filename')
    print("\n=== 按文件分组 ===")
    for stat in stats_by_file[:5]:
        print(f"  {stat}")

    tracemalloc.stop()

# ✅ 使用快照追踪内存泄漏
def detect_memory_leak() -> None:
    tracemalloc.start(10)  # 追踪 10 帧调用栈

    def get_stats_summary() -> str:
        snapshot = tracemalloc.take_snapshot()
        stats = snapshot.statistics('lineno')
        total = sum(s.size for s in stats)
        return f"Total: {total / 1024 / 1024:.2f} MB"

    # 第一轮
    data1 = [list(range(100_000)) for _ in range(10)]
    print(f"After round 1: {get_stats_summary()}")

    # 释放
    del data1

    # 第二轮
    data2 = [list(range(100_000)) for _ in range(10)]
    print(f"After round 2: {get_stats_summary()}")

    tracemalloc.stop()
```

---

## 4. 常见性能陷阱

### 4.1 全局查找 vs 局部变量

```python
import timeit
import math

# ❌ 慢：每次循环都做全局查找
def slow_loop(n: int) -> float:
    total = 0.0
    for i in range(n):
        total += math.sqrt(i)  # 每次查找 math.sqrt
    return total

# ✅ 快：缓存到局部变量
def fast_loop(n: int) -> float:
    sqrt = math.sqrt  # 局部变量查找更快
    total = 0.0
    for i in range(n):
        total += sqrt(i)
    return total

# ✅ 更快：使用函数内置方法
def fastest_loop(n: int) -> float:
    return sum(math.sqrt(i) for i in range(n))

# 基准测试验证
# slow_loop:  ~2.1s for n=10_000_000
# fast_loop:  ~1.6s for n=10_000_000
# fastest_loop: ~1.8s for n=10_000_000
```

### 4.2 字符串拼接

```python
import timeit

# ❌ 慢：字符串拼接创建大量中间对象
def bad_concat(strings: list[str]) -> str:
    result = ""
    for s in strings:
        result += s  # 每次创建新字符串对象！
    return result

# ✅ 快：使用 join（一次分配内存）
def good_concat(strings: list[str]) -> str:
    return "".join(strings)

# ✅ 格式化场景：f-string 最优
def format_bad(name: str, age: int) -> str:
    return "Name: " + name + ", Age: " + str(age)

def format_good(name: str, age: int) -> str:
    return f"Name: {name}, Age: {age}"

# 基准测试：join 比 += 快 10-100x（取决于字符串数量）
strings = [f"item_{i}" for i in range(10000)]
# bad_concat:  ~150ms
# good_concat: ~0.3ms
```

### 4.3 列表推导 vs map/filter

```python
import timeit

data = list(range(100_000))

# ✅ 列表推导通常更快且更可读
squares_comp = [x * x for x in data]
evens_comp = [x for x in data if x % 2 == 0]

# map + lambda 通常更慢（lambda 调用开销）
squares_map = list(map(lambda x: x * x, data))  # ❌ 比推导慢

# ✅ map 使用内置函数时反而更快
squares_map_builtin = list(map(str, data))  # ✅ 比推导快
squares_comp_str = [str(x) for x in data]   # 比 map(str, data) 慢

# filter 等价写法
evens_filter = list(filter(lambda x: x % 2 == 0, data))  # ❌ lambda 慢
evens_comp2 = [x for x in data if x % 2 == 0]            # ✅ 推导更快
```

### 4.4 dict 查找 vs set 查找

```python
import timeit

# ✅ set 查找 O(1)，比 list 查找 O(n) 快得多
large_list = list(range(100_000))
large_set = set(large_list)
large_dict = {i: i for i in range(100_000)}

# 查找性能对比
# list 查找 99999:  ~2ms (线性扫描)
# set 查找 99999:   ~0.05μs (哈希)
# dict 查找 99999:  ~0.05μs (哈希)

# ✅ 需要快速判断存在性时用 set
def has_item_set(items: set[int], target: int) -> bool:
    return target in items  # O(1)

# ❌ list 的 in 操作是 O(n)
def has_item_list(items: list[int], target: int) -> bool:
    return target in items  # O(n)

# 💡 去重：set 比手动去重快
# 慢：seen = set(); [seen.add(x) or x for x in data if x not in seen]
# 快：list(set(data))（如果不需保序）
```

### 4.5 生成器 vs 列表的内存权衡

```python
import sys
import tracemalloc

# ✅ 大数据集用生成器节省内存
def read_large_file_gen(filepath: str):
    """逐行读取，内存占用 O(1)"""
    with open(filepath) as f:
        for line in f:
            yield line.strip()

# ❌ 列表方式加载全部到内存
def read_large_file_list(filepath: str) -> list[str]:
    """内存占用 O(n)"""
    with open(filepath) as f:
        return [line.strip() for line in f]

# 内存对比
small_gen = (x * x for x in range(1_000_000))
small_list = [x * x for x in range(1_000_000)]

print(f"生成器大小: {sys.getsizeof(small_gen)} bytes")   # ~104 bytes
print(f"列表大小:   {sys.getsizeof(small_list)} bytes")   # ~8.5 MB

# ⚠️ 权衡：生成器只能遍历一次
tracemalloc.start()
gen = (x ** 2 for x in range(100))
first_sum = sum(gen)   # 消耗完
second_sum = sum(gen)  # 返回 0！生成器已耗尽
tracemalloc.stop()
```

### 4.6 __slots__ 内存优化

```python
import sys

# ❌ 默认实例：使用 __dict__ 存储属性（占更多内存）
class Point:
    def __init__(self, x: float, y: float) -> None:
        self.x = x
        self.y = y

# ✅ __slots__: 固定属性集合，使用紧凑存储
class PointOptimized:
    __slots__ = ('x', 'y')

    def __init__(self, x: float, y: float) -> None:
        self.x = x
        self.y = y

# 内存对比
p1 = Point(1.0, 2.0)
p2 = PointOptimized(1.0, 2.0)

print(f"普通实例: {sys.getsizeof(p1)} bytes")     # ~48 bytes (+ __dict__)
print(f"__slots__ 实例: {sys.getsizeof(p2)} bytes")  # ~32 bytes

# __slots__ 节省约 40-50% 内存
# 适用于：创建大量实例时（如数据模型、节点对象）

# ⚠️ 注意：__slots__ 限制了动态属性
# p2.z = 3.0  # ❌ AttributeError!

# ✅ 结合 dataclass 使用 __slots__
from dataclasses import dataclass

@dataclass(slots=True)  # Python 3.10+
class DataPoint:
    x: float
    y: float
    label: str
```

### 4.7 缓存策略

```python
from functools import cache, lru_cache
import math

# ✅ @cache: 无限缓存（Python 3.9+，推荐用于纯函数）
@cache
def fibonacci(n: int) -> int:
    if n < 2:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

# 第一次调用 fibonacci(100): 计算 100 次
# 第二次调用 fibonacci(100): 直接返回缓存值

# ✅ @lru_cache: 有限缓存（内存受限时使用）
@lru_cache(maxsize=1024)
def expensive_computation(x: float, y: float) -> float:
    return math.sin(x) * math.cos(y) + math.exp(x + y)

# 查看缓存统计
print(expensive_computation.cache_info())
# cache_info(hits=0, misses=1, maxsize=1024, currsize=1)

# 手动清理缓存
expensive_computation.cache_clear()
```

```python
# ❌ 陷阱：缓存不可哈希的参数
@cache
def bad_cache(data: list[int]) -> int:  # ❌ list 不可哈希
    return sum(data)

# ✅ 解决：转换为可哈希类型
@cache
def good_cache(data: tuple[int, ...]) -> int:  # ✅ tuple 可哈希
    return sum(data)

# 或者使用 frozenset
@cache
def process_set(items: frozenset[str]) -> int:
    return len(items)
```

---

## 5. 数据结构选型指南

### 5.1 list vs tuple vs deque vs array

```python
from collections import deque
from array import array
import timeit

# ┌────────────┬──────────┬──────────┬────────────┬─────────────────┐
# │ 数据结构    │ 随机访问  │ 头部插入  │ 内存开销    │ 适用场景         │
# ├────────────┼──────────┼──────────┼────────────┼─────────────────┤
# │ list       │ O(1)     │ O(n)     │ 中         │ 通用序列         │
# │ tuple      │ O(1)     │ 不支持    │ 低（不可变）│ 常量/字典键      │
# │ deque      │ O(n)     │ O(1)     │ 中         │ 队列/栈          │
# │ array      │ O(1)     │ O(n)     │ 最低       │ 同类型数值大数据  │
# └────────────┴──────────┴──────────┴────────────┴─────────────────┘

# ✅ deque: 高效的队列/栈操作
queue: deque[int] = deque()
queue.append(1)       # 尾部添加 O(1)
queue.appendleft(0)   # 头部添加 O(1) — list 做不到！
queue.pop()           # 尾部移除 O(1)
queue.popleft()       # 头部移除 O(1) — list 需要 O(n)

# ❌ 错误：用 list 模拟队列（头部弹出是 O(n)）
bad_queue: list[int] = []
bad_queue.append(1)
_ = bad_queue.pop(0)  # O(n)！数据量大时性能灾难

# ✅ array: 同类型数值数据的紧凑存储
# 内存：array 存储原始 C 值，list 存储 PyObject 指针
nums_array = array('i', range(1_000_000))   # 4MB
nums_list = list(range(1_000_000))           # ~28MB（含对象开销）

# ✅ tuple: 作为字典键或集合成员（list 不行）
location_data: dict[tuple[int, int], str] = {
    (0, 0): "origin",
    (1, 2): "point_a",
}
```

---

## 6. 惰性求值与短路优化

```python
# ✅ 惰性求值：只在需要时计算
def first_match(data: list[str], patterns: list[str]) -> str | None:
    """利用 any() 的短路特性"""
    for item in data:
        if any(item.startswith(p) for p in patterns):  # any 短路
            return item
    return None

# ✅ 短路条件评估
def process_safe(data: dict[str, list[int]] | None) -> float:
    # data 为 None 时立即返回，不执行后续
    if data is None or len(data) == 0:
        return 0.0
    # data["values"] 不存在时也不报错
    return sum(data.get("values", [])) / max(len(data.get("values", [])), 1)

# ✅ itertools 惰性处理大数据
from itertools import islice, chain

def process_large_stream(stream, batch_size: int = 1000):
    """分批处理惰性流"""
    while True:
        batch = list(islice(stream, batch_size))
        if not batch:
            break
        yield from process_batch(batch)

def process_batch(batch: list[str]) -> list[str]:
    return [line.upper() for line in batch]
```

---

## 7. Python 对象内存布局基础

```python
import sys

# CPython 对象内存布局：
# ┌──────────────────────────────────────────┐
# │ PyObject_HEAD                            │
# │   ob_refcnt: Py_ssize_t  (引用计数)       │  8 bytes
# │   ob_type: *PyTypeObject  (类型指针)      │  8 bytes
# │ ─────────────────────────────────────    │
# │ 对象特有数据                              │
# │   (如 int 的值、list 的指针数组等)         │
# └──────────────────────────────────────────┘

# 常见对象的内存开销
print(f"空对象:    {sys.getsizeof(object())} bytes")   # 16
print(f"空 tuple:  {sys.getsizeof(())} bytes")          # 40
print(f"空 list:   {sys.getsizeof([])} bytes")          # 56
print(f"空 dict:   {sys.getsizeof({})} bytes")          # 64
print(f"空 set:    {sys.getsizeof(set())} bytes")       # 200+
print(f"int (0):   {sys.getsizeof(0)} bytes")           # 28
print(f"str (''):  {sys.getsizeof('')} bytes")          # 49

# 💡 关键结论：
# 1. 空 dict 比空 list 大 8 bytes（哈希表开销）
# 2. 每个 int 对象 28 bytes（不是 8 bytes！）
# 3. 小整数（-5 到 256）被缓存，共享同一对象
# 4. str 对象包含长度、哈希值等元数据

# ✅ 利用缓存机制
a = 256
b = 256
print(a is b)  # True — 共享缓存对象

c = 257
d = 257
print(c is d)  # False — 超出缓存范围
```

---

## 8. 何时该用 C 扩展 / Cython / mypyc

### 决策矩阵

```
性能需求分析：
│
├─ 纯 Python 优化后仍不够？
│  ├─ 是特定函数是瓶颈 → Cython（类型注解 + C 编译）
│  ├─ 需要调用现有 C 库 → ctypes / cffi
│  ├─ 数值计算密集 → numpy / numba
│  └─ 想保持纯 Python 代码 → mypyc（编译 mypy 类型注解）
│
└─ 尚未尝试 Python 层优化？
   └─ 先优化算法 → 数据结构 → 内置函数 → 再考虑 C 扩展
```

```python
# ✅ Cython 示例：将 Python 函数编译为 C
# file: fast_math.pyx
# def compute_sum(int n):
#     cdef int i
#     cdef long long total = 0
#     for i in range(n):
#         total += i
#     return total
# 编译后通常快 10-100x

# ✅ mypyc: 零改动编译（利用已有类型注解）
# pip install mypyc
# mypyc my_module.py
# 要求：代码有完整的类型注解
# 典型加速：2-5x

# ✅ numba: JIT 编译数值计算
# from numba import jit
# @jit(nopython=True)
# def mandelbrot(x: float, y: float, max_iter: int) -> int:
#     z = complex(0, 0)
#     c = complex(x, y)
#     for i in range(max_iter):
#         z = z * z + c
#         if abs(z) > 2:
#             return i
#     return max_iter
```

---

## 9. Profiling 工作流速查

```python
# ✅ 完整性能分析流程
import cProfile
import pstats
import tracemalloc

def full_profiling(target_func) -> None:
    """一键式性能分析"""
    # 1. CPU 分析
    profiler = cProfile.Profile()
    profiler.enable()
    result = target_func()
    profiler.disable()

    stats = pstats.Stats(profiler)
    stats.sort_stats('tottime')
    print("=== CPU Profile (top 15 by total time) ===")
    stats.print_stats(15)

    # 2. 调用图（可用 snakeviz 可视化）
    # pip install snakeviz
    # profiler.dump_stats("profile.prof")
    # snakeviz profile.prof

# ✅ 快速对比两种实现
import timeit

def benchmark(name_a: str, func_a, name_b: str, func_b, n: int = 10000) -> None:
    time_a = timeit.timeit(func_a, number=n)
    time_b = timeit.timeit(func_b, number=n)
    ratio = time_a / time_b
    winner = name_a if ratio > 1 else name_b
    print(f"{name_a}: {time_a:.4f}s | {name_b}: {time_b:.4f}s")
    print(f"Winner: {winner} ({abs(ratio):.2f}x faster)")
```

---

## 10. 性能优化检查清单

```
1. □ 用 cProfile 确认瓶颈位置（不要猜测！）
2. □ 用正确的数据结构（set 替代 list 查找、deque 替代 list 队列）
3. □ 避免在循环内做重复计算（提取常量、缓存属性访问）
4. □ 使用内置函数和标准库（通常用 C 实现，比纯 Python 快）
5. □ 生成器处理大数据流（节省内存，不一定要更快）
6. □ 字符串用 join 拼接（不用 +=）
7. □ 用 __slots__ 减少大量实例的内存
8. □ 用 @cache / @lru_cache 缓存纯函数结果
9. □ 考虑局部变量缓存全局查找
10. □ 最后才考虑 C 扩展 / Cython / numba
```
