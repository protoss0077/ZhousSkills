# 常用标准库精选

> 对标 Python 官方文档：https://docs.python.org/3/library/
> 适用版本：Python 3.11+

---

## 1. 文本处理：re / textwrap / string

```python
import re, textwrap, string
from collections import defaultdict

# ✅ 正确：预编译正则 + 命名分组
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
DATE_RE = re.compile(r"(?P<year>\d{4})-(?P<month>\d{2})-(?P<day>\d{2})")

def parse_date(s: str) -> dict[str, str] | None:
    m = DATE_RE.fullmatch(s)
    return m.groupdict() if m else None

# ❌ 错误：循环中重复编译正则（性能差）
# for text in texts:
#     re.findall(r"[\w.+-]+@[\w-]+\.[\w.-]+", text)

# ✅ textwrap.dedent 处理多行字符串
msg = textwrap.dedent("""\
    Usage: app [OPTIONS]
      --help     Show help.
""")
# ✅ string 常量
SAFE_CHARS = string.ascii_letters + string.digits
```

## 2. 数据格式：json / csv / tomllib / configparser

```python
import json, csv, tomllib, configparser
from datetime import datetime, date
from pathlib import Path
from typing import Any, Iterator

# --- json：自定义日期序列化 ---
def json_default(obj: Any) -> Any:
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    raise TypeError(f"Not serializable: {type(obj).__name__}")

data = {"ts": datetime(2024, 1, 15, 10, 30)}
serialized = json.dumps(data, default=json_default, ensure_ascii=False)
# ❌ 错误：不处理 datetime -> TypeError

# --- csv：必须指定 newline="" 和 encoding ---
def read_csv(path: Path) -> Iterator[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)

# ❌ 错误：path.open("r") 不指定 newline/encoding

# --- tomllib（Python 3.11+ 内置，必须 rb 模式）---
config = tomllib.loads('[server]\nhost = "localhost"\nport = 8080')
# ❌ 错误：tomllib.load(open(f, "r"))  # TypeError，必须 "rb"

# --- configparser：内置类型转换 ---
cfg = configparser.ConfigParser()
cfg.read_string("[db]\nport = 5432\ndebug = true")
port: int = cfg.getint("db", "port")          # 5432
debug: bool = cfg.getboolean("db", "debug")    # True
timeout: int = cfg.getint("db", "timeout", fallback=30)
```

## 3. 日期时间：datetime / zoneinfo / time

```python
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import time

# ✅ 正确：始终用时区感知的 datetime
now_utc = datetime.now(timezone.utc)
meeting = datetime(2024, 6, 15, 14, 0, tzinfo=ZoneInfo("America/New_York"))
print(meeting.astimezone(ZoneInfo("Asia/Shanghai")))

# ❌ 错误：datetime.utcnow() — 返回 naive datetime，3.12 弃用
# ❌ 错误：timezone(timedelta(hours=8)) — 不处理夏令时
# ✅ 替代：datetime.now(timezone.utc) + ZoneInfo("Asia/Shanghai")

# ✅ 测耗时用 perf_counter，检测超时用 monotonic
start = time.perf_counter()
elapsed = time.perf_counter() - start

deadline = time.monotonic() + 30
while time.monotonic() < deadline:
    if check(): break
    time.sleep(0.1)
# ❌ 错误：time.time() 测耗时（受 NTP 时钟调整影响）
```

## 4. 文件路径：pathlib / glob / shutil / tempfile

```python
from pathlib import Path
import shutil, tempfile, os

# ✅ 正确：Path 链式操作 + 原子写入
def atomic_write(path: Path, content: str) -> None:
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(content)
        Path(tmp).replace(path)  # 原子替换
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise

# ✅ 递归查找
all_py = list(Path("src").rglob("*.py"))

# ✅ shutil 实用工具
shutil.copytree("src", "dst", dirs_exist_ok=True)
usage = shutil.disk_usage("/")
python_path = shutil.which("python3")

# ❌ 错误：字符串拼接路径 "config/" + "logs/app.log"
```

## 5. 数学：decimal / fractions / random

```python
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
import random

# ✅ 金融计算必须用 Decimal
total = (Decimal("19.99") * Decimal("1.08")).quantize(
    Decimal("0.01"), rounding=ROUND_HALF_UP
)
# ❌ 错误：float 金融计算 — 19.99 * 1.08 = 21.5892...（精度丢失）
# ❌ 错误：Decimal(0.1) — 从 float 构造，继承浮点误差
# ✅ 正确：Decimal("0.1") — 从字符串构造

# ✅ 精确分数
assert Fraction(1, 3) + Fraction(1, 6) == Fraction(1, 2)

# ❌ 错误：random 生成密码/令牌（可预测）
# ✅ 安全场景用 secrets 模块
```

## 6. 数据结构：collections / heapq / bisect

```python
from collections import defaultdict, Counter, deque, ChainMap
import heapq, bisect

# defaultdict 嵌套索引
index: defaultdict[str, list[int]] = defaultdict(list)
for i, word in enumerate(["hello", "world", "hello"]):
    index[word].append(i)

# Counter 集合运算
c = Counter("abracadabra")
top3 = c.most_common(3)  # [('a',5), ('b',2), ('r',2)]

# deque 滑动窗口
def moving_avg(data: list[float], w: int) -> list[float]:
    d: deque[float] = deque(maxlen=w)
    return [sum(d)/w for v in data if not (d.append(v) or len(d)<w)]

# ChainMap 多层配置合并
cfg = ChainMap({"color": "blue"}, {"debug": True}, {"color": "red", "user": "guest"})
# cfg["color"] -> "blue"（优先级从左到右递减）

# heapq Top-K + 优先队列
top_k = heapq.nlargest(3, [5, 1, 8, 3, 9, 2])  # [9, 8, 5]
merged = list(heapq.merge([1,3,5], [2,4,6]))    # [1,2,3,4,5,6]

# bisect 有序查找
grades = ["F","D","C","B","A"]
def grade(score: int) -> str:
    return grades[bisect.bisect([60,70,80,90], score)]
```

## 7. 函数式：functools / itertools

```python
from functools import cache, lru_cache, partial, singledispatch
from itertools import (
    chain, islice, groupby, accumulate, pairwise, batched,
    product, combinations, zip_longest
)

# ✅ cache / lru_cache
@cache
def fib(n: int) -> int:
    return n if n < 2 else fib(n-1) + fib(n-2)

@lru_cache(maxsize=256)
def lookup(key: str) -> str:
    return key.upper()

# ✅ partial 固定参数
def power(base: float, exp: float) -> float: return base ** exp
square = partial(power, exp=2)

# ✅ singledispatch 类型分派
from typing import Any
@singledispatch
def serialize(obj: Any) -> str: return str(obj)
@serialize.register(list)
def _(obj: list) -> str: return f"list[{len(obj)}]"

# ✅ Python 3.12+: batched 分批 / pairwise 相邻配对
batches = list(batched(range(10), 3))       # [(0,1,2),(3,4,5),(6,7,8),(9,)]
diffs = [b-a for a,b in pairwise([1,3,6,10])]  # [2,3,4]

# ❌ 陷阱：groupby 必须先排序！
sorted_data = sorted(data, key=lambda x: x[0])
grouped = {k: list(v) for k, v in groupby(sorted_data, key=lambda x: x[0])}
```

## 8. 系统：os / sys / subprocess

```python
import os, sys, subprocess

# ✅ 环境变量安全读取
db_url = os.environ.get("DATABASE_URL", "sqlite:///default.db")

# ✅ subprocess 始终用参数列表
result = subprocess.run(
    ["git", "log", "--oneline", "-5"],
    capture_output=True, text=True, timeout=30, check=True,
)

# ❌ 危险：shell=True + 用户输入 = 命令注入
# subprocess.run(f"echo {user_input}", shell=True)  # 安全漏洞！
# ❌ 不设 timeout -> 可能产生僵尸进程
```

## 9. 网络基础：urllib.parse / uuid

```python
from urllib.parse import urlencode, urlparse
import uuid

# ✅ URL 参数编码
qs = urlencode({"q": "Python 教程", "page": 1})
# "q=Python+%E6%95%99%E7%A8%8B&page=1"

# ✅ URL 解析
p = urlparse("https://example.com/api/v1?key=val#sec")
assert p.scheme == "https" and p.netloc == "example.com"

# ✅ 唯一标识符
request_id = str(uuid.uuid4())
```

## 10. 日志：handlers / rotation / structured logging

```python
import logging, logging.handlers
from pathlib import Path

def setup_logging(log_dir: Path, level: int = logging.INFO) -> None:
    log_dir.mkdir(parents=True, exist_ok=True)
    fmt = logging.Formatter("%(asctime)s | %(levelname)-8s | %(name)s | %(message)s")
    # 文件轮转：50MB/文件，保留 10 份
    fh = logging.handlers.RotatingFileHandler(
        log_dir / "app.log", maxBytes=50*1024*1024, backupCount=10, encoding="utf-8")
    fh.setFormatter(fmt)
    ch = logging.StreamHandler()
    ch.setFormatter(fmt)
    root = logging.getLogger()
    root.setLevel(level)
    root.addHandler(fh)
    root.addHandler(ch)

logger = logging.getLogger(__name__)
def process(order_id: int) -> None:
    logger.info("Processing order", extra={"order_id": order_id})
    try:
        pass  # 业务逻辑
    except Exception:
        logger.exception("Failed", extra={"order_id": order_id})
        raise

# ❌ 错误：循环中重复 addHandler -> 日志重复输出
```

## 常见陷阱速查

| 陷阱 | 正确做法 |
|------|----------|
| `datetime.utcnow()` (3.12 弃用) | `datetime.now(timezone.utc)` |
| JSON 序列化 datetime | 自定义 `default` 函数 |
| `subprocess(shell=True)` | 参数列表 `["cmd", "arg"]` |
| `float` 做金融计算 | `decimal.Decimal` |
| 循环中 `re.findall(pattern)` | 预编译 `re.compile(pattern)` |
| `time.time()` 测耗时 | `time.perf_counter()` |
| CSV 不指定 `newline=""` | 始终 `newline="", encoding="utf-8"` |
| `open()` 不指定 `encoding` | 始终 `encoding="utf-8"` |
| `groupby` 不先排序 | 必须先 `sorted()` |
