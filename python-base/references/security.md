# 安全编码

> 对标 Python 官方文档：https://docs.python.org/3/library/secrets.html | hashlib | hmac
> 适用版本：Python 3.11+

---

## 1. secrets vs random — 密码学安全随机数

```python
import secrets, random

# ✅ 正确：安全令牌/密码/API Key 必须用 secrets
token: str = secrets.token_urlsafe(32)       # URL 安全的随机令牌
hex_token: str = secrets.token_hex(16)       # 32 字符十六进制
secure_int: int = secrets.randbelow(100)     # [0, 100) 安全随机整数

# ✅ 生成密码
def generate_password(length: int = 16) -> str:
    alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%"
    while True:
        pwd = "".join(secrets.choice(alphabet) for _ in range(length))
        if (any(c.islower() for c in pwd)
                and any(c.isupper() for c in pwd)
                and any(c.isdigit() for c in pwd)
                and sum(c in "!@#$%" for c in pwd) >= 2):
            return pwd

# ❌ 错误：用 random 生成安全令牌（Mersenne Twister 可预测）
# bad_token = "".join(random.choices("abc123", k=32))
# ❌ 错误：random.randint 生成密码
```

## 2. hashlib — 哈希摘要

```python
import hashlib
from pathlib import Path

# ✅ 正确：使用 SHA-256 或更安全的算法
def hash_data(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

# ✅ SHA-3（Python 3.6+）
sha3_hash = hashlib.sha3_256(data).hexdigest()

# ✅ BLAKE2（更快，可替代 SHA-256）
blake2_hash = hashlib.blake2b(data, digest_size=32).hexdigest()

# ✅ 大文件哈希（分块读取，不全量加载）
def file_hash(path: Path, algorithm: str = "sha256") -> str:
    h = hashlib.new(algorithm)
    with path.open("rb") as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

# ❌ 错误：用 MD5/SHA-1 做安全用途（已发现碰撞）
# weak = hashlib.md5(data).hexdigest()    # 仅可用于非安全校验（如文件完整性）
# weak = hashlib.sha1(data).hexdigest()   # 已不推荐用于安全场景
# ✅ MD5/SHA-1 仍可用于非安全场景：校验和、数据去重等
```

## 3. hmac — 消息认证

```python
import hmac, hashlib

# ✅ 正确：验证消息完整性和来源
def sign_message(key: bytes, message: bytes) -> str:
    return hmac.new(key, message, hashlib.sha256).hexdigest()

def verify_message(key: bytes, message: bytes, signature: str) -> bool:
    expected = sign_message(key, message)
    return hmac.compare_digest(expected, signature)  # 时序安全比较

# ✅ 时序安全比较（防止时序攻击）
# ❌ 错误：用 == 比较签名（会因字符匹配长度泄露信息）
# if signature == expected:  # 时序攻击漏洞！
# ✅ 正确：hmac.compare_digest(expected, signature)
```

## 4. 密码存储：永远不要自己实现

```python
# ✅ 正确：使用专业的密码哈希库
# pip install bcrypt  或  pip install argon2-cffi

# --- bcrypt 示例 ---
import bcrypt

def hash_password(password: str) -> bytes:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt)

def verify_password(password: str, hashed: bytes) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed)

# --- hashlib.pbkdf2_hmac（标准库方案）---
import hashlib, os

def pbkdf2_hash(password: str) -> tuple[bytes, bytes]:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 500_000)
    return salt, dk  # 存储 salt + dk

# ❌ 错误：自己实现密码哈希
# hash = hashlib.sha256(password.encode()).hexdigest()  # 无盐，可被彩虹表攻击
# ❌ 错误：用 MD5 哈希密码
# ❌ 错误：固定盐值（每个用户必须用独立随机盐）
```

## 5. 注入防护

### 5.1 SQL 注入

```python
import sqlite3

# ✅ 正确：参数化查询
def get_user(db: sqlite3.Connection, name: str) -> dict | None:
    cursor = db.execute("SELECT * FROM users WHERE name = ?", (name,))
    row = cursor.fetchone()
    return dict(row) if row else None

# ❌ 致命错误：字符串拼接 SQL
# db.execute(f"SELECT * FROM users WHERE name = '{name}'")
# 攻击输入: name = "'; DROP TABLE users; --"

# ❌ 错误：用 format 拼接
# db.execute("SELECT * FROM users WHERE name = '{}'".format(name))
```

### 5.2 命令注入

```python
import subprocess, shlex

# ✅ 正确：参数列表，不经过 shell
def get_file_size(path: str) -> str:
    result = subprocess.run(
        ["stat", "--format=%s", path],
        capture_output=True, text=True, timeout=5,
    )
    return result.stdout.strip()

# ❌ 致命错误：shell=True + 字符串拼接
# subprocess.run(f"stat {path}", shell=True)
# 攻击输入: path = "file.txt; rm -rf /"

# ✅ 如果必须用 shell=True，用 shlex.quote 转义
import shlex
safe_path = shlex.quote(user_path)
subprocess.run(f"ls {safe_path}", shell=True)  # 仍然不推荐
```

### 5.3 路径遍历

```python
from pathlib import Path

# ✅ 正确：验证路径在允许的目录内
def safe_read(base_dir: Path, filename: str) -> str:
    base = base_dir.resolve()
    target = (base / filename).resolve()
    # 确保目标在基础目录内
    if not target.is_relative_to(base):  # Python 3.9+
        raise ValueError(f"Path traversal detected: {filename}")
    return target.read_text(encoding="utf-8")

# ✅ Python 3.12+：os.path.commonpath
import os
base = "/var/data"
user_input = "../etc/passwd"
target = os.path.normpath(os.path.join(base, user_input))
# "/etc/passwd" — 不在 "/var/data" 下，拒绝访问

# ❌ 错误：不验证直接拼接路径
# Path(f"/var/data/{user_input}").read_text()
# user_input = "../../../etc/passwd" -> 读取系统文件！
```

## 6. subprocess 安全

```python
import subprocess

# ✅ 安全清单
# 1. 永远不用 shell=True + 用户输入
# 2. 始终用参数列表
# 3. 设置 timeout
# 4. 设置 check=True 或手动检查 returncode
# 5. 验证命令路径（防止 PATH 劫持）

# ✅ 使用绝对路径防止 PATH 劫持
import shutil
git_path = shutil.which("git")
if git_path is None:
    raise RuntimeError("git not found")

result = subprocess.run(
    [git_path, "status"],
    capture_output=True, text=True,
    timeout=10, check=True,
)
```

## 7. 敏感数据处理

```python
import logging, os

# ✅ 日志脱敏
SENSITIVE_KEYS = {"password", "secret", "token", "api_key", "ssn", "credit_card"}

def sanitize_for_log(data: dict) -> dict:
    return {
        k: "***REDACTED***" if k.lower() in SENSITIVE_KEYS else v
        for k, v in data.items()
    }

# ✅ 环境变量优于硬编码
db_password = os.environ.get("DB_PASSWORD")
if not db_password:
    raise RuntimeError("DB_PASSWORD not set")

# ✅ 内存中敏感变量用后覆盖（尽力而为）
secret_key = os.environ.get("SECRET_KEY", "")
try:
    use_key(secret_key)
finally:
    secret_key = ""  # 覆盖引用（不能保证内存立即释放，但减少窗口）

# ❌ 错误：日志中打印敏感信息
# logger.info(f"User login: {username}, password: {password}")
# ❌ 错误：异常信息泄露内部路径
# raise Exception(f"Error in /internal/path/config.py: {e}")
```

## 8. HTTPS/TLS 验证

```python
import urllib.request, ssl

# ✅ 正确：默认启用 TLS 验证（Python 3 默认行为）
response = urllib.request.urlopen("https://api.example.com/data")

# ❌ 危险：禁用 TLS 验证
# ctx = ssl.create_default_context()
# ctx.check_hostname = False
# ctx.verify_mode = ssl.CERT_NONE
# urllib.request.urlopen("https://...", context=ctx)  # 中间人攻击！

# ✅ 正确：自定义 CA 证书
# ctx = ssl.create_default_context(cafile="/path/to/ca-bundle.crt")
```

## 9. 环境变量 vs 配置文件 vs 密钥管理

```python
import os
from pathlib import Path

# ✅ 分层策略（优先级从高到低）：
# 1. 命令行参数
# 2. 环境变量
# 3. 配置文件（.env / config.toml）
# 4. 默认值

def get_config() -> dict:
    return {
        "db_url": os.environ.get("DATABASE_URL", "sqlite:///local.db"),
        "debug": os.environ.get("DEBUG", "false").lower() == "true",
        "log_level": os.environ.get("LOG_LEVEL", "INFO"),
    }

# ✅ 配置文件权限：敏感文件只允许当前用户读写
# os.chmod("config.env", 0o600)

# ❌ 错误：密码硬编码在源码中
# ❌ 错误：把密钥提交到 Git
# ❌ 错误：在日志/异常中暴露密钥
```

## 10. eval/exec — 绝对禁止

```python
# ❌ 致命危险：eval/exec 执行任意代码
# eval(user_input)       # 用户可执行 os.system("rm -rf /")
# exec(user_code)        # 任意代码执行

# ✅ 替代方案
# 1. 解析表达式：用 ast.literal_eval（仅允许字面量）
import ast
result = ast.literal_eval("[1, 2, 3]")  # 安全
# result = ast.literal_eval("__import__('os')")  # ValueError（安全拒绝）

# 2. 动态属性访问：用 getattr 代替 eval
# ❌ eval(f"obj.{attr_name}")
# ✅ getattr(obj, attr_name)

# 3. 动态模块导入：用 importlib
import importlib
mod = importlib.import_module("myapp.plugins." + safe_module_name)
```

## 常见陷阱速查

| 陷阱 | 正确做法 |
|------|----------|
| `random` 生成安全令牌 | `secrets.token_urlsafe(32)` |
| MD5/SHA-1 做安全哈希 | SHA-256 / BLAKE2b |
| `==` 比较签名 | `hmac.compare_digest()` |
| 自己实现密码哈希 | bcrypt / argon2 |
| SQL 字符串拼接 | 参数化查询 `?` 占位符 |
| `subprocess(shell=True)` | 参数列表 `["cmd", "arg"]` |
| 不验证用户路径 | `Path.resolve()` + `is_relative_to()` |
| `eval(user_input)` | `ast.literal_eval()` 或 `getattr()` |
| 禁用 TLS 验证 | 保持默认验证 |
| 日志中打印密码/令牌 | 脱敏 `***REDACTED***` |
| pickle 反序列化不可信数据 | JSON / msgpack 替代 |
| 硬编码密钥 | 环境变量 / 密钥管理服务 |
