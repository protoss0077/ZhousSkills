# I/O 与序列化

> 对标 Python 官方文档：https://docs.python.org/3/library/io.html | https://docs.python.org/3/library/json.html
> 适用版本：Python 3.11+

---

## 1. io 模块：文本流 vs 二进制流

```python
import io
from typing import TextIO, BinaryIO

# ✅ StringIO：内存中的文本流
buf = io.StringIO("Hello\nWorld\n")
assert buf.readline() == "Hello\n"
assert buf.getvalue() == "Hello\nWorld\n"

# ✅ BytesIO：内存中的二进制流
bin_buf = io.BytesIO(b"\x00\x01\x02")
assert bin_buf.read(1) == b"\x00"

# ✅ 类型注解中使用 TextIO / BinaryIO
def process_text(stream: TextIO) -> list[str]:
    return stream.readlines()

def process_binary(stream: BinaryIO) -> bytes:
    return stream.read()

# ❌ 错误：用 StringIO 处理二进制数据
# buf = io.StringIO(b"data")  # TypeError!
```

## 2. 文件操作最佳实践

```python
from pathlib import Path

# ✅ 正确：始终指定 encoding，使用 with 管理
def read_file(path: Path) -> str:
    with path.open("r", encoding="utf-8") as f:
        return f.read()

def write_file(path: Path, content: str) -> None:
    with path.open("w", encoding="utf-8") as f:
        f.write(content)

# ✅ 正确：逐行读取大文件（内存友好）
def process_lines(path: Path) -> None:
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            process(line.strip())

# ❌ 错误：不指定 encoding（跨平台编码不一致）
# ❌ 错误：f = open(path); data = f.read()  # 未关闭文件
# ❌ 错误：f.read() 一次性读入大文件（内存爆炸）

# ✅ Path 的便捷方法（内部已处理关闭）
text = path.read_text(encoding="utf-8")
data = path.read_bytes()
path.write_text("hello", encoding="utf-8")
```

## 3. 文本编码：UTF-8 优先与错误策略

```python
from pathlib import Path

# ✅ 正确：统一 UTF-8
path = Path("data.txt")
text = path.read_text(encoding="utf-8")

# ✅ 编码错误处理策略
raw = b"caf\xe9"  # Latin-1 编码

# "replace" — 无法解码的替换为 U+FFFD
text1 = raw.decode("utf-8", errors="replace")  # "caf"

# "ignore" — 跳过无法解码的字节
text2 = raw.decode("utf-8", errors="ignore")   # "caf"

# "surrogateescape" — 保留原始字节（文件往返安全）
text3 = raw.decode("utf-8", errors="surrogateescape")
back = text3.encode("utf-8", errors="surrogateescape")
assert back == raw

# ✅ BOM 处理
utf8_bom = b"\xef\xbb\xbfHello"
# 使用 utf-8-sig 自动去除 BOM
text = utf8_bom.decode("utf-8-sig")  # "Hello"
# ❌ 错误：用 "utf-8" 解码带 BOM 的文件 -> "\ufeffHello"（BOM 残留）

# ❌ 错误：在不同平台假设默认编码
# ❌ 错误：混用不同编码读写同一文件
```

## 4. JSON 高级用法

```python
import json
from datetime import datetime, date
from typing import Any

# ✅ 自定义编码器（类方式）
class DataEncoder(json.JSONEncoder):
    def default(self, obj: Any) -> Any:
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        if isinstance(obj, set):
            return sorted(obj)
        return super().default(obj)

data = {"ts": datetime.now(), "tags": {"a", "b"}}
result = json.dumps(data, cls=DataEncoder, ensure_ascii=False, indent=2)

# ✅ 自定义解码器（object_hook）
def parse_dates(obj: dict[str, Any]) -> dict[str, Any]:
    for key, val in obj.items():
        if isinstance(val, str):
            try:
                obj[key] = datetime.fromisoformat(val)
            except ValueError:
                pass
    return obj

raw = '{"created": "2024-01-15T10:30:00", "name": "Alice"}'
obj = json.loads(raw, object_hook=parse_dates)
# obj["created"] -> datetime(2024, 1, 15, 10, 30)

# ✅ JSON Lines 格式处理（每行一个 JSON）
from pathlib import Path

def read_jsonl(path: Path) -> list[dict[str, Any]]:
    results = []
    with path.open("r", encoding="utf-8") as f:
        for lineno, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                results.append(json.loads(line))
            except json.JSONDecodeError as e:
                raise ValueError(f"Line {lineno}: {e}") from e
    return results

# ❌ 陷阱：JSON 键名顺序不保证（用 object_pairs_hook 保持顺序）
# ❌ 陷阱：大数字精度丢失（JavaScript 只支持 53 位整数）
# ❌ 陷阱：ensure_ascii=True（默认）会把中文转义为 \uXXXX
```

## 5. TOML：tomllib（Python 3.11+ 内置）

```python
import tomllib
from pathlib import Path
from typing import Any

# ✅ 正确：rb 模式读取文件
def load_config(path: Path) -> dict[str, Any]:
    with path.open("rb") as f:
        return tomllib.load(f)

# ✅ 从字符串解析
config = tomllib.loads("""
[server]
host = "0.0.0.0"
port = 8080
enabled = true

[[servers]]
name = "alpha"
[servers.config]
memory = 16

[[servers]]
name = "beta"
[servers.config]
memory = 32
""")
# config["servers"] -> [{"name":"alpha","config":{"memory":16}}, ...]

# ❌ 错误：用文本模式 "r" 打开文件 -> TypeError
# ❌ 注意：TOML 区分整数和浮点数 — port = 8080 是 int，rate = 1.0 是 float
```

## 6. pickle 安全风险与替代方案

```python
import pickle

# ❌ 严重安全警告：pickle 反序列化可执行任意代码
# 永远不要反序列化不可信来源的 pickle 数据！
# pickle.loads(b"\x80\x04\x95...")  # 可执行 os.system("rm -rf /")

# ✅ 替代方案选型
# | 场景             | 推荐方案              | 理由                      |
# |------------------|-----------------------|---------------------------|
# | Web API 数据交换 | json                  | 通用、安全、可读          |
# | Python 内部缓存  | pickle（仅限可信数据）| 支持所有 Python 类型      |
# | 高性能序列化     | msgpack / protobuf    | 二进制、紧凑、跨语言      |
# | 配置文件         | toml / yaml           | 人类可读                  |

# ✅ 如果必须用 pickle，限制反序列化范围
import pickletools
import io

def safe_pickle_check(data: bytes) -> bool:
    """检查 pickle 数据是否包含危险操作。"""
    dangerous = {"os.system", "subprocess", "eval", "exec", "__import__"}
    output = io.StringIO()
    pickletools.dis(data, out=output)
    for op in output.getvalue().splitlines():
        if any(d in op for d in dangerous):
            return False
    return True
```

## 7. 大文件处理

```python
import json, csv
from pathlib import Path
from typing import Iterator, Any

# ✅ 分块读取大文本文件
def read_in_chunks(path: Path, chunk_size: int = 8192) -> Iterator[str]:
    with path.open("r", encoding="utf-8") as f:
        while chunk := f.read(chunk_size):
            yield chunk

# ✅ 流式处理 JSON Lines（不一次加载全部）
def stream_jsonl(path: Path) -> Iterator[dict[str, Any]]:
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                yield json.loads(line)

# ✅ 流式处理大 CSV
def stream_csv(path: Path) -> Iterator[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        yield from reader

# ✅ 写入大文件：逐块写入，不用 list 全量缓存
def write_large(path: Path, data: Iterator[str]) -> None:
    with path.open("w", encoding="utf-8") as f:
        for chunk in data:
            f.write(chunk + "\n")

# ❌ 错误：data = path.read_text()  # 文件大于内存时 OOM
# ❌ 错误：lines = f.readlines()    # 全部加载到内存
```

## 常见陷阱速查

| 陷阱 | 正确做法 |
|------|----------|
| 文件未关闭 `f = open()` | `with path.open() as f:` |
| 不指定 `encoding` | 始终 `encoding="utf-8"` |
| `pickle.loads` 不可信数据 | 用 JSON/msgpack 替代 |
| `open(f, "r")` 读 TOML | 必须 `open(f, "rb")` |
| BOM 文件用 `"utf-8"` 解码 | 用 `"utf-8-sig"` |
| `f.read()` 读大文件 | 逐行迭代 `for line in f:` |
| JSON 日期序列化 | 自定义 `default` 或 `JSONEncoder` |
| CSV 不指定 `newline=""` | 始终指定（避免 Windows 多余空行） |
| `ensure_ascii=True`（默认） | `ensure_ascii=False` 保留中文 |
