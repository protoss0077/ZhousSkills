# Python 并发模型完全指南

> 对标 Python 官方文档：
> - https://docs.python.org/3/library/threading.html
> - https://docs.python.org/3/library/multiprocessing.html
> - https://docs.python.org/3/library/concurrent.futures.html
> - https://docs.python.org/3/library/asyncio.html
> 适用版本：Python 3.11+

---

## 1. GIL 的本质与影响

CPython 的全局解释器锁（GIL）确保同一时刻只有一个线程执行 Python 字节码。这意味着 **CPU 密集型**的多线程无法真正并行。

### GIL 对不同任务的影响

```
┌────────────────────────────────────────────────────────┐
│  任务类型          │  推荐方案          │  原因         │
├────────────────────────────────────────────────────────┤
│  CPU 密集型        │  multiprocessing   │  绕过 GIL     │
│  (计算/加密/解析)  │  或 C 扩展         │  真正并行     │
├────────────────────────────────────────────────────────┤
│  I/O 密集型        │  asyncio           │  高并发，     │
│  (网络/文件/DB)    │  或 threading      │  低开销       │
├────────────────────────────────────────────────────────┤
│  混合型            │  ProcessPoolExecutor│  分阶段处理   │
│                   │  + asyncio         │               │
└────────────────────────────────────────────────────────┘
```

```python
# ✅ 验证 GIL 存在：CPU 密集型任务多线程不加速
import threading
import time

def cpu_bound(n: int) -> int:
    """纯计算任务"""
    return sum(i * i for i in range(n))

# 单线程
start = time.perf_counter()
cpu_bound(10_000_000)
single = time.perf_counter() - start

# 多线程（由于 GIL，几乎不会更快）
start = time.perf_counter()
threads = [threading.Thread(target=cpu_bound, args=(5_000_000,)) for _ in range(2)]
for t in threads:
    t.start()
for t in threads:
    t.join()
multi = time.perf_counter() - start

print(f"单线程: {single:.3f}s, 多线程: {multi:.3f}s")
# 多线程可能更慢！因为线程切换有额外开销
```

> **注：** Python 3.13 引入了实验性的 free-threaded 模式（PEP 703），通过 `--disable-gil` 编译可移除 GIL，但尚处于实验阶段。

---

## 2. 选型决策树

```
需要并发？
│
├─ 任务是 I/O 密集型？
│  ├─ 大量并发连接（数千+）？ → asyncio
│  ├─ 少量并发 + 已有同步代码？ → threading
│  └─ 新代码 + 标准方案？ → asyncio
│
├─ 任务是 CPU 密集型？
│  ├─ 需要并行计算？ → multiprocessing / ProcessPoolExecutor
│  └─ 需要极致性能？ → C 扩展 / Cython / numpy
│
└─ 混合任务？
   └─ asyncio + to_thread / ProcessPoolExecutor
```

```python
# ✅ I/O 密集型：asyncio 方案
import asyncio
import aiohttp

async def fetch_all(urls: list[str]) -> list[str]:
    async with aiohttp.ClientSession() as session:
        tasks = [session.get(url) for url in urls]
        responses = await asyncio.gather(*tasks)
        return [await r.text() for r in responses]

# ✅ CPU 密集型：ProcessPoolExecutor 方案
from concurrent.futures import ProcessPoolExecutor
import math

def compute_heavy(data: list[float]) -> float:
    return sum(math.sqrt(x) for x in data)

async def main() -> None:
    data = [float(i) for i in range(10_000_000)]
    # 将 CPU 密集任务放到进程池
    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(None, compute_heavy, data)
```

---

## 3. threading：线程原语

### 3.1 Thread 与 Lock

```python
import threading
from dataclasses import dataclass, field

@dataclass
class ThreadSafeCounter:
    _value: int = 0
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def increment(self) -> None:
        with self._lock:  # ✅ 使用 with 自动释放
            self._value += 1

    @property
    def value(self) -> int:
        with self._lock:
            return self._value

# ❌ 错误：忘记加锁导致竞态条件
class BadCounter:
    def __init__(self) -> None:
        self._value = 0

    def increment(self) -> None:
        # 多线程下可能丢失计数！
        self._value += 1
```

### 3.2 RLock、Condition、Event、Semaphore、Barrier

```python
import threading

# RLock: 可重入锁（同一线程可多次获取）
class ReentrantCache:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._data: dict[str, str] = {}

    def get(self, key: str) -> str | None:
        with self._lock:
            return self._data.get(key)

    def get_or_load(self, key: str) -> str:
        with self._lock:  # ✅ 同一线程可再次获取 RLock
            result = self.get(key)
            if result is None:
                result = f"loaded_{key}"
                self._data[key] = result
            return result

# Event: 线程间信号通知
class GracefulShutdown:
    def __init__(self) -> None:
        self._stop_event = threading.Event()

    def request_stop(self) -> None:
        self._stop_event.set()

    def should_stop(self) -> bool:
        return self._stop_event.is_set()

    def wait_for_stop(self, timeout: float | None = None) -> bool:
        return self._stop_event.wait(timeout=timeout)

# Semaphore: 限制并发数量
class ConnectionPool:
    def __init__(self, max_connections: int = 5) -> None:
        self._sem = threading.Semaphore(max_connections)

    def execute(self, query: str) -> str:
        with self._sem:  # 最多 5 个线程同时执行
            return f"Result of: {query}"

# Barrier: 等待所有线程到达同一点
def parallel_phase_computation(n_threads: int = 4) -> None:
    barrier = threading.Barrier(n_threads)

    def worker(phase: int, thread_id: int) -> None:
        for p in range(phase):
            print(f"Thread-{thread_id} phase {p}")
            barrier.wait()  # 等待所有线程完成当前阶段

    threads = [
        threading.Thread(target=worker, args=(3, i))
        for i in range(n_threads)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
```

---

## 4. ThreadPoolExecutor 与 ProcessPoolExecutor

```python
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor, Future
import time

# ✅ 推荐：使用上下文管理器自动清理
def fetch_urls(urls: list[str]) -> list[str]:
    with ThreadPoolExecutor(max_workers=10) as executor:
        # map 保持顺序返回
        results = list(executor.map(fetch_single_url, urls))
        return results

def fetch_single_url(url: str) -> str:
    # 模拟网络请求
    time.sleep(0.1)
    return f"Content of {url}"

# ✅ 使用 Future 对象获取结果
def process_with_futures(data: list[int]) -> list[int]:
    with ProcessPoolExecutor() as executor:
        futures: list[Future[int]] = [
            executor.submit(heavy_computation, item) for item in data
        ]
        # 按提交顺序获取结果
        return [f.result(timeout=30) for f in futures]

def heavy_computation(x: int) -> int:
    return x ** 2

# ✅ as_completed: 按完成顺序处理（不阻塞等待最慢的任务）
from concurrent.futures import as_completed

def process_as_completed(tasks: list[int]) -> None:
    with ThreadPoolExecutor(max_workers=4) as executor:
        future_to_task = {
            executor.submit(heavy_computation, t): t for t in tasks
        }
        for future in as_completed(future_to_task):
            task = future_to_task[future]
            try:
                result = future.result()
                print(f"Task {task} completed: {result}")
            except Exception as e:
                print(f"Task {task} failed: {e}")
```

### Future 回调

```python
from concurrent.futures import ThreadPoolExecutor

def on_success(future: Future[int]) -> None:
    print(f"Success: {future.result()}")

def on_failure(future: Future[int]) -> None:
    print(f"Failed: {future.exception()}")

def handle_done(future: Future[int]) -> None:
    """统一回调：检查成功或失败"""
    if future.exception() is not None:
        print(f"Error: {future.exception()}")
    else:
        print(f"Result: {future.result()}")

with ThreadPoolExecutor(max_workers=2) as executor:
    future = executor.submit(lambda: 42)
    future.add_done_callback(handle_done)
```

---

## 5. multiprocessing 详解

### 5.1 Process、Queue、Pipe

```python
import multiprocessing as mp
from multiprocessing import Process, Queue, Pipe

# ✅ Queue: 多进程安全的消息队列
def producer(queue: Queue[str]) -> None:
    for i in range(10):
        queue.put(f"message_{i}")
    queue.put("DONE")  # 哨兵值通知消费者退出

def consumer(queue: Queue[str]) -> None:
    while True:
        msg = queue.get()
        if msg == "DONE":
            break
        print(f"Received: {msg}")

# ❌ 陷阱：Queue 死锁
def bad_producer(q: Queue[str]) -> None:
    q.put("X" * 10_000_000)  # 数据量超过管道缓冲区

# ✅ 正确：先取数据再 join
if __name__ == "__main__":
    q: Queue[str] = Queue()
    p = Process(target=producer, args=(q,))
    p.start()

    # 先消费数据，再 join 进程
    while True:
        msg = q.get()
        if msg == "DONE":
            break
        print(msg)
    p.join()  # ✅ 在取完数据后 join
```

```python
# ✅ Pipe: 双向通信（仅两个进程）
def sender(conn: mp.Connection) -> None:
    conn.send({"action": "compute", "data": [1, 2, 3]})
    conn.close()

def receiver(conn: mp.Connection) -> None:
    msg = conn.recv()
    print(f"Got: {msg}")
    conn.close()

if __name__ == "__main__":
    parent_conn, child_conn = Pipe()
    p = Process(target=receiver, args=(child_conn,))
    p.start()
    sender(parent_conn)
    p.join()
```

### 5.2 Manager 与共享内存

```python
from multiprocessing import Manager, shared_memory
import numpy as np

# Manager: 跨进程共享可变状态（有网络开销）
def shared_dict_example() -> None:
    with Manager() as manager:
        shared_data: dict[str, int] = manager.dict()
        shared_data["counter"] = 0

        def increment(d: dict[str, int]) -> None:
            for _ in range(1000):
                d["counter"] = d.get("counter", 0) + 1

        processes = [Process(target=increment, args=(shared_data,)) for _ in range(4)]
        for p in processes:
            p.start()
        for p in processes:
            p.join()

        print(f"Final counter: {shared_data['counter']}")

# ✅ 共享内存：高性能数据共享（Python 3.8+）
def shared_memory_example() -> None:
    # 创建共享内存块
    shm = shared_memory.SharedMemory(create=True, size=1024)
    try:
        # 用 numpy 操作共享内存
        arr = np.ndarray(128, dtype=np.float64, buffer=shm.buf)
        arr[:] = np.arange(128, dtype=np.float64)
        print(f"Shared array sum: {arr.sum()}")
    finally:
        shm.close()
        shm.unlink()  # 清理共享内存
```

### 5.3 进程间通信（IPC）模式

```python
# IPC 模式选型指南
# ┌─────────────────┬───────────────┬─────────────┬──────────────────┐
# │ 模式            │ 适用场景       │ 性能        │ 限制             │
# ├─────────────────┼───────────────┼─────────────┼──────────────────┤
# │ Queue           │ 生产者-消费者  │ 中（序列化） │ pickle 限制      │
# │ Pipe            │ 两进程双向通信 │ 中（序列化） │ 仅限两端         │
# │ shared_memory   │ 大数据共享     │ 高（零拷贝） │ 需手动同步       │
# │ Manager         │ 共享字典/列表  │ 低（网络）   │ 序列化开销大     │
# │ Value/Array     │ 简单共享变量   │ 高          │ 仅基本类型       │
# └─────────────────┴───────────────┴─────────────┴──────────────────┘

from multiprocessing import Value, Array

def shared_value_example() -> None:
    counter = Value('i', 0)  # 'i' = 整数
    data = Array('d', 10)    # 'd' = double, 长度 10

    def worker(cnt: Value, arr: Array) -> None:
        with cnt.get_lock():  # ✅ 共享值也需要锁
            cnt.value += 1
        arr[0] = 3.14

    processes = [Process(target=worker, args=(counter, data)) for _ in range(4)]
    for p in processes:
        p.start()
    for p in processes:
        p.join()

    print(f"Counter: {counter.value}")  # 可能不是 4！需要加锁
```

---

## 6. async 与 sync 的桥接

```python
import asyncio
from concurrent.futures import ThreadPoolExecutor

# ✅ asyncio.to_thread: 在 asyncio 中调用阻塞函数（Python 3.9+）
async def async_with_blocking() -> str:
    # 将阻塞操作放到线程池
    result = await asyncio.to_thread(blocking_io_operation)
    return result

def blocking_io_operation() -> str:
    import time
    time.sleep(1)
    return "I/O done"

# ✅ run_in_executor: 使用自定义线程池
async def async_with_custom_pool() -> str:
    loop = asyncio.get_running_loop()
    with ThreadPoolExecutor(max_workers=4) as pool:
        result = await loop.run_in_executor(pool, blocking_io_operation)
        return result

# ✅ 在同步代码中运行异步函数
def sync_calling_async() -> str:
    result = asyncio.run(async_with_blocking())
    return result

# ❌ 陷阱：在已有事件循环中调用 asyncio.run
async def some_async() -> None:
    # ❌ RuntimeError: asyncio.run() 不能在正在运行的事件循环中调用
    # asyncio.run(other_async())

    # ✅ 正确：使用 await
    await other_async()

async def other_async() -> None:
    pass
```

---

## 7. 死锁预防

```python
import threading

# ❌ 经典死锁：两个线程以不同顺序获取两把锁
lock_a = threading.Lock()
lock_b = threading.Lock()

def thread_1() -> None:
    with lock_a:
        with lock_b:  # 等待 lock_b
            print("Thread 1")

def thread_2() -> None:
    with lock_b:
        with lock_a:  # 等待 lock_a → 死锁！
            print("Thread 2")

# ✅ 预防方案 1：固定锁获取顺序
def thread_1_fixed() -> None:
    with lock_a:
        with lock_b:
            print("Thread 1")

def thread_2_fixed() -> None:
    with lock_a:  # ✅ 同样的顺序
        with lock_b:
            print("Thread 2")

# ✅ 预防方案 2：使用超时避免永久阻塞
def try_acquire_safely() -> bool:
    acquired = lock_a.acquire(timeout=5.0)
    if not acquired:
        return False
    try:
        acquired_b = lock_b.acquire(timeout=5.0)
        if not acquired_b:
            return False
        try:
            print("Got both locks")
            return True
        finally:
            lock_b.release()
    finally:
        lock_a.release()

# ✅ 预防方案 3：使用 contextlib 管理多锁
from contextlib import contextmanager
from typing import Generator

@contextmanager
def acquire_locks(*locks: threading.Lock) -> Generator[None, None, None]:
    """按固定顺序获取多把锁，防止死锁"""
    sorted_locks = sorted(locks, key=id)
    for lock in sorted_locks:
        lock.acquire()
    try:
        yield
    finally:
        for lock in reversed(sorted_locks):
            lock.release()
```

---

## 8. 常见陷阱

### 8.1 Daemon 线程

```python
import threading
import time

# ❌ 陷阱：daemon 线程在主线程退出时被强制终止
def background_worker() -> None:
    while True:
        print("Working...")
        time.sleep(1)

t = threading.Thread(target=background_worker, daemon=True)
t.start()
# 主线程结束后，daemon 线程立即终止，可能丢失数据！

# ✅ 正确：使用 Event 实现优雅退出
class Worker:
    def __init__(self) -> None:
        self._stop = threading.Event()

    def run(self) -> None:
        while not self._stop.is_set():
            print("Working...")
            self._stop.wait(timeout=1.0)  # 可中断的等待
        print("Gracefully stopped")

    def stop(self) -> None:
        self._stop.set()

worker = Worker()
t = threading.Thread(target=worker.run)
t.start()
# ... 稍后
worker.stop()
t.join()  # ✅ 等待线程完成清理
```

### 8.2 Pickle 限制

```python
# ❌ 陷阱：multiprocessing 使用 spawn 时，目标函数必须是可 pickle 的
import multiprocessing as mp

class TaskRunner:
    def run(self) -> None:
        print("Running")

if __name__ == "__main__":
    runner = TaskRunner()
    # ❌ spawn 模式下，实例方法需要可 pickle
    # p = mp.Process(target=runner.run)  # 某些平台可能失败

    # ✅ 使用顶层函数
    p = mp.Process(target=top_level_function, args=(runner,))
    p.start()
    p.join()

def top_level_function(runner: TaskRunner) -> None:
    runner.run()
```

### 8.3 Copy-on-Write（fork 模式）

```python
# ❌ 陷阱：fork 后子进程修改父进程数据不影响父进程
import multiprocessing as mp

shared_list: list[int] = []

def child_append() -> None:
    shared_list.append(42)  # 只修改子进程自己的副本！
    print(f"Child: {shared_list}")

if __name__ == "__main__":
    shared_list.extend([1, 2, 3])
    p = mp.Process(target=child_append)
    p.start()
    p.join()
    print(f"Parent: {shared_list}")  # [1, 2, 3] — 不受影响！

    # ✅ 正确方式：使用 Manager 或 Queue 共享数据
```

---

## 9. 线程安全的数据结构

```python
import queue
import threading
from collections import deque

# ✅ queue.Queue: 线程安全的 FIFO 队列
task_queue: queue.Queue[str] = queue.Queue(maxsize=100)

def worker() -> None:
    while True:
        task = task_queue.get()
        if task is None:
            break
        try:
            process(task)
        finally:
            task_queue.task_done()

# ✅ collections.deque: 线程安全的双端队列（append/popleft 原子操作）
event_log: deque[str] = deque(maxlen=1000)

def log_event(event: str) -> None:
    event_log.append(event)  # ✅ 线程安全

def consume_events() -> list[str]:
    events: list[str] = []
    while event_log:
        try:
            events.append(event_log.popleft())  # ✅ 线程安全
        except IndexError:
            break
    return events

def process(task: str) -> None:
    print(f"Processing: {task}")
```
