# 项目结构与打包

> 对标 Python Packaging User Guide：https://packaging.python.org/
> 适用版本：Python 3.11+

---

## 1. 项目结构：src layout（推荐）

```
myproject/
├── pyproject.toml
├── README.md
├── .python-version        # pyenv/uv 版本锁定
├── .gitignore
├── .pre-commit-config.yaml
├── src/
│   └── myproject/
│       ├── __init__.py
│       ├── py.typed       # PEP 561 类型标记
│       ├── core.py
│       ├── cli.py
│       └── utils.py
├── tests/
│   ├── conftest.py
│   └── test_core.py
└── docs/
    └── index.md
```

✅ **src layout 优势：** 防止导入未安装的本地包；测试运行已安装版本，与用户行为一致。
❌ **flat layout 问题：** `import myproject` 可能导入源码目录而非安装版本。

## 2. pyproject.toml 完整规范（PEP 621）

```toml
[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[project]
name = "myproject"
version = "0.1.0"
description = "A brief description"
readme = "README.md"
requires-python = ">=3.11"
license = {text = "MIT"}
authors = [{name = "Author", email = "author@example.com"}]
classifiers = [
    "Development Status :: 4 - Beta",
    "Programming Language :: Python :: 3.11",
    "Programming Language :: Python :: 3.12",
    "Typing :: Typed",
]
dependencies = [
    "requests>=2.31.0",
    "pydantic>=2.5.0",
]

[project.optional-dependencies]
dev = ["pytest>=7.4", "pytest-cov>=4.1", "mypy>=1.7", "ruff>=0.4"]

[project.scripts]
myproject = "myproject.cli:main"

[project.urls]
Homepage = "https://github.com/user/myproject"
Repository = "https://github.com/user/myproject"

[tool.ruff]
line-length = 100
target-version = "py311"

[tool.mypy]
python_version = "3.11"
strict = true

[tool.pytest.ini_options]
minversion = "7.0"
addopts = ["-ra", "--strict-markers", "--cov=myproject", "--cov-report=term-missing"]
testpaths = ["tests"]

[tool.coverage.report]
exclude_lines = ["pragma: no cover", "if TYPE_CHECKING:", "def __repr__"]
```

## 3. 构建后端选择

| 构建后端 | 适用场景 | 特点 |
|----------|----------|------|
| **hatchling** | 新项目首选 | 纯 Python，配置简洁 |
| **setuptools** | 兼容老项目 | 最成熟，配置复杂 |
| **poetry-core** | 使用 Poetry | 内置依赖解析和锁文件 |
| **flit-core** | 纯 Python 库 | 极简，自动读取元数据 |

## 4. 依赖管理：应用 vs 库

```toml
# ✅ 应用：lock 文件固定精确版本
# pyproject.toml 中声明范围，lock 文件锁定
dependencies = ["requests>=2.31.0"]   # 范围
# uv.lock -> requests==2.31.0（精确）

# ✅ 库：宽松范围，让使用者灵活
dependencies = [
    "requests>=2.28,<3",              # 允许 2.x
    "pydantic>=2.0,<3",
]

# ❌ 库不应锁定精确版本（会与其他库冲突）
# ❌ 库不应过度约束（如 requests==2.31.0）
```

## 5. 虚拟环境与 Python 版本管理

```bash
# ✅ uv（推荐）
uv init myproject
uv venv                        # 自动检测 .python-version
uv pip install -e ".[dev]"     # 可编辑安装 + 开发依赖
uv add requests                # 添加依赖
uv lock                        # 锁定版本

# ✅ pyenv（版本管理）
pyenv install 3.12.4
pyenv local 3.12.4             # 写入 .python-version

# ✅ venv（标准库）
python -m venv .venv && source .venv/bin/activate

# ❌ 不设 .python-version -> 团队成员可能用不同版本
# ❌ 全局安装包 -> 污染系统环境
```

## 6. 发布到 PyPI

```bash
# 1. 构建
python -m build
# 2. 检查
twine check dist/*
# 3. 上传（TestPyPI 先测试）
twine upload --repository testpypi dist/*
# 4. 正式上传
twine upload dist/*
```

```yaml
# .github/workflows/publish.yml — CI 自动发布
name: Publish
on:
  release:
    types: [published]
jobs:
  publish:
    runs-on: ubuntu-latest
    environment: pypi
    permissions:
      id-token: write  # Trusted Publishing
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v3
      - run: uv build
      - uses: pypa/gh-action-pypi-publish@release/v1
```

## 7. Docker 化 Python 应用

```dockerfile
# ✅ 多阶段构建 + slim 镜像 + 非 root 运行
FROM python:3.12-slim AS builder
WORKDIR /app
COPY pyproject.toml .
RUN pip install --no-cache-dir --prefix=/install .

FROM python:3.12-slim AS runtime
WORKDIR /app
COPY --from=builder /install /usr/local
COPY src/ ./src/
RUN useradd -m appuser
USER appuser
CMD ["python", "-m", "myproject"]
```

❌ **常见 Docker 错误：** 用完整 `python:3.12` 镜像（体积大）；root 运行；忘记 `.dockerignore`。

## 8. pre-commit hooks

```yaml
# .pre-commit-config.yaml
repos:
  - repo: https://github.com/astral-sh/ruff-pre-commit
    rev: v0.4.0
    hooks:
      - id: ruff
        args: [--fix]
      - id: ruff-format
  - repo: https://github.com/pre-commit/mirrors-mypy
    rev: v1.10.0
    hooks:
      - id: mypy
        additional_dependencies: [types-requests]
```

## 9. __init__.py 与版本管理

```python
# src/myproject/__init__.py
"""MyProject — 简短描述。"""
from myproject.core import main_function, CoreClass

__version__ = "0.1.0"
__all__ = ["main_function", "CoreClass"]

import logging
logger = logging.getLogger(__name__)
logger.addHandler(logging.NullHandler())  # 库默认不输出日志
```

✅ 暴露公共 API + NullHandler。
❌ 在 `__init__.py` 中写大量业务逻辑。
❌ 忘记 `py.typed` 空文件 -> 使用者 mypy 无法检查类型。

## 10. 版本规范

```
# ✅ SemVer — 适合库
# MAJOR.MINOR.PATCH — 破坏性变更升 MAJOR
# 1.0.0 -> 1.1.0（新功能） -> 2.0.0（破坏性）

# ✅ CalVer — 适合应用
# 2024.1.0, 2024.6.15

# ❌ 手动在多处维护版本号
# ✅ 单一数据源：pyproject.toml 或 __version__.py
```

## 常见陷阱速查

| 陷阱 | 正确做法 |
|------|----------|
| flat layout 导入源码 | 使用 src layout |
| `setup.py` 手动管理 | `pyproject.toml`（PEP 621） |
| 库锁定精确版本 | 库用范围，应用用 lock 文件 |
| Docker 完整镜像 | `slim` + 多阶段构建 |
| 不设 `.python-version` | 锁定 Python 版本 |
| editable install 后测试失败 | 重新 `pip install -e .` |
| 无 `py.typed` 标记 | 发布类型信息必须添加 |
| `setup.cfg` 残留配置 | 迁移到 `pyproject.toml` |
| `if __name__` 做 CLI 入口 | `[project.scripts]` 入口点 |
| 硬编码私有仓库凭据 | 环境变量 + CI secrets |
