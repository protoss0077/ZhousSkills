# 测试

> 对标 pytest 官方文档 + unittest.mock
> 适用版本：Python 3.11+

---

## 1. pytest 配置完整参考

```toml
# pyproject.toml
[tool.pytest.ini_options]
minversion = "7.0"
addopts = [
    "-ra", "--strict-markers", "--strict-config",
    "--cov=myproject", "--cov-report=term-missing", "--cov-report=html",
    "--tb=short",
]
testpaths = ["tests"]
pythonpath = ["src"]
markers = [
    "slow: marks tests as slow",
    "integration: marks integration tests",
    "unit: marks unit tests",
]

[tool.coverage.run]
source = ["src"]
branch = true

[tool.coverage.report]
exclude_lines = [
    "pragma: no cover", "def __repr__",
    "raise AssertionError", "raise NotImplementedError",
    "if __name__ == .__main__.:", "if TYPE_CHECKING:",
]
fail_under = 85
```

## 2. 测试基础结构

```python
# tests/test_user.py
import pytest
from myproject.user import User, UserService

# ✅ 独立测试，无状态依赖
def test_user_creation() -> None:
    user = User(id=1, name="Alice", email="alice@example.com")
    assert user.name == "Alice"
    assert user.is_active is True

# ✅ 测试异常
def test_user_invalid_email() -> None:
    with pytest.raises(ValueError, match="Invalid email"):
        User(id=1, name="Alice", email="invalid")

# ✅ 测试类组织相关测试
class TestUserService:
    def test_create_user(self) -> None:
        service = UserService()
        user = service.create(name="Bob", email="bob@example.com")
        assert user.id > 0

# ❌ 错误：测试间共享可变状态
# shared_data = []  # 模块级变量，顺序影响结果
```

## 3. Fixture 作用域与策略

```python
# conftest.py
import pytest
from typing import Iterator
from myproject.database import Database

# function（默认）：每个测试一个实例
@pytest.fixture
def db() -> Iterator[Database]:
    database = Database("test.db")
    database.create_tables()
    yield database
    database.drop_tables()
    database.close()

# module 作用域：同模块共享（适合慢速资源）
@pytest.fixture(scope="module")
def expensive_client() -> Iterator[object]:
    client = create_client()
    yield client
    client.close()

# session 作用域：整个测试会话共享
@pytest.fixture(scope="session")
def test_config() -> dict:
    return {"db_url": "sqlite:///test.db", "debug": False}

# ✅ factory fixture：返回创建函数
@pytest.fixture
def user_factory(db: Database):
    created: list[User] = []
    def _make(name: str = "Test", email: str | None = None) -> User:
        email = email or f"{name.lower()}@test.com"
        user = db.insert(User(name=name, email=email))
        created.append(user)
        return user
    yield _make
    for u in created:
        db.delete(u)

# ❌ 错误：fixture 顺序依赖（A 依赖 B 的副作用）
# ❌ 错误：fixture 中做过多工作（违反单一职责）
```

## 4. conftest.py 分层策略

```
tests/
├── conftest.py              # 全局 fixture（db、client 等）
├── unit/
│   ├── conftest.py          # 单元测试 fixture（mock 对象）
│   └── test_service.py
├── integration/
│   ├── conftest.py          # 集成测试 fixture（真实数据库）
│   └── test_workflow.py
└── e2e/
    ├── conftest.py          # E2E fixture（浏览器等）
    └── test_full_flow.py
```

```python
# tests/conftest.py — 全局共享
@pytest.fixture(scope="session")
def test_config() -> dict:
    return {"db_url": "sqlite:///test.db"}

# tests/unit/conftest.py — 单元测试 mock
@pytest.fixture
def mock_db() -> Mock:
    db = Mock()
    db.insert.return_value = User(id=1, name="Mock", email="m@t.com")
    return db

# tests/integration/conftest.py — 真实资源
@pytest.fixture(scope="module")
def real_db() -> Iterator[Database]:
    db = Database(os.environ.get("TEST_DB_URL", "sqlite:///test_int.db"))
    db.create_tables()
    yield db
    db.drop_tables()
```

## 5. parametrize 高级用法

```python
import pytest

# ✅ 基本参数化
@pytest.mark.parametrize("input_val,expected", [
    (2, 4), (3, 9), (4, 16), (-2, 4),
])
def test_square(input_val: int, expected: int) -> None:
    assert square(input_val) == expected

# ✅ 带 ID 的参数化（输出更清晰）
@pytest.mark.parametrize("email,valid", [
    pytest.param("user@example.com", True, id="valid"),
    pytest.param("invalid", False, id="no_at"),
    pytest.param("@example.com", False, id="no_user"),
    pytest.param("user@", False, id="no_domain"),
])
def test_email_validation(email: str, valid: bool) -> None:
    assert is_valid_email(email) == valid

# ✅ 多参数交叉组合（2×3 = 6 次）
@pytest.mark.parametrize("base", [2, 10])
@pytest.mark.parametrize("exp", [0, 1, 2])
def test_power(base: int, exp: int) -> None:
    assert base ** exp >= 0

# ✅ fixture 参数化
@pytest.fixture(params=["sqlite", "postgresql"])
def db_engine(request: pytest.FixtureRequest) -> str:
    return request.param
```

## 6. Mock 完整指南

```python
from unittest.mock import Mock, AsyncMock, patch
import pytest

# ✅ Mock 控制返回值
def test_api_call() -> None:
    mock_client = Mock()
    mock_client.get.return_value = {"status": "ok"}
    result = mock_client.get("/api/data")
    assert result == {"status": "ok"}
    mock_client.get.assert_called_once_with("/api/data")

# ✅ side_effect：模拟异常/多次调用
def test_retry() -> None:
    mock_api = Mock()
    mock_api.fetch.side_effect = [
        ConnectionError("fail"),
        ConnectionError("fail"),
        {"data": "success"},
    ]
    result = retry(mock_api)
    assert result == {"data": "success"}
    assert mock_api.fetch.call_count == 3

# ✅ patch 装饰器（注意顺序：从下到上）
@patch("myapp.service.send_email")
@patch("myapp.service.create_token")
def test_register(mock_token: Mock, mock_email: Mock) -> None:
    mock_token.return_value = "tok123"
    service = UserService()
    service.register("user@test.com")
    mock_email.assert_called_once_with(to="user@test.com", token="tok123")

# ✅ AsyncMock：异步函数
@pytest.mark.asyncio
async def test_async_fetch() -> None:
    mock_db = AsyncMock()
    mock_db.fetch_user.return_value = User(id=1, name="Alice")
    service = AsyncService(mock_db)
    user = await service.get_user(1)
    mock_db.fetch_user.assert_awaited_once_with(1)

# ✅ spec：限制 mock 只允许真实属性
mock_user = Mock(spec=User(id=1, name="T", email="t@t.com"))
# mock_user.nonexistent  # AttributeError（安全！）

# ❌ 陷阱：mock 过度 — 测试通过但实际代码全错
# ❌ 陷阱：patch 路径错误 — 必须 patch 使用处，非定义处
# ❌ 陷阱：忘记设置 return_value -> 返回 Mock 对象而非预期值
```

## 7. 外部服务隔离

```python
# ✅ 策略 1：依赖注入（最推荐）
class PaymentService:
    def __init__(self, gateway: PaymentGateway) -> None:
        self._gateway = gateway

    def charge(self, amount: int) -> bool:
        return self._gateway.process(amount)

def test_payment() -> None:
    mock_gw = Mock(spec=PaymentGateway)
    mock_gw.process.return_value = True
    service = PaymentService(mock_gw)
    assert service.charge(100) is True

# ✅ 策略 2：标记跳过外部服务测试
@pytest.mark.integration
def test_real_gateway() -> None:
    """需要真实网关，本地跳过。"""
    assert RealGateway().health_check()
# 运行：pytest -m "not integration"

# ✅ 策略 3：testcontainers（集成测试用临时 Docker）
# pip install testcontainers
```

## 8. doctest — 文档即测试

```python
def calculate_discount(price: float, rate: float) -> float:
    """计算折扣价。

    >>> calculate_discount(100, 0.2)
    80.0
    >>> calculate_discount(50, 0.0)
    50.0
    """
    return price * (1 - rate)

# 运行：pytest --doctest-modules src/
# ❌ doctest 不适合复杂测试，适合简单函数示例
```

## 9. hypothesis — 属性测试

```python
from hypothesis import given, strategies as st, settings

# ✅ 属性测试：验证不变量而非具体用例
@given(st.integers(), st.integers())
def test_addition_commutative(a: int, b: int) -> None:
    assert a + b == b + a

@given(st.lists(st.integers()))
def test_sorted_is_ordered(lst: list[int]) -> None:
    result = sorted(lst)
    for i in range(len(result) - 1):
        assert result[i] <= result[i + 1]

# ❌ hypothesis 测试慢 -> 用 @settings(max_examples=50) 控制
```

## 10. 测试分层与覆盖率

```
测试金字塔：
         /  E2E  \          <- 少量：真实环境全流程
        /  集成    \        <- 适量：多组件交互
       /  单元测试  \       <- 大量：单个函数/类
```

```bash
# ✅ 覆盖率运行
pytest --cov=myproject --cov-report=term-missing --cov-report=html

# ✅ 覆盖率目标建议
# 单元测试：>= 85%  |  整体项目：>= 80%

# ❌ 100% 覆盖率 ≠ 没有 bug
# ❌ 为覆盖率写 assert True（无意义）
```

## 常见陷阱速查

| 陷阱 | 正确做法 |
|------|----------|
| 测试间共享可变状态 | 每个测试独立 fixture |
| fixture 顺序依赖 | 显式依赖声明 |
| mock 过度 | 只 mock 外部依赖 |
| patch 路径错误 | patch 使用处，非定义处 |
| `AsyncMock` 未 await | `assert_awaited_once_with()` |
| 测试依赖网络/数据库 | 依赖注入 + mock |
| 浮点数 `assert ==` | `pytest.approx()` |
| 不标记慢测试 | `@pytest.mark.slow` + `-m "not slow"` |
| doctest 用于复杂逻辑 | 只展示简单示例 |
| 追求 100% 覆盖率 | 关注关键路径，>= 80% |
