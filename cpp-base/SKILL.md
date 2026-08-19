---
name: cpp-base
description: 使用 C++17+ 以及用 CMake 配置构建系统，编写、构建并调试 现代C++ 应用程序的基本准则；
license: MIT
metadata:
  author: Zhou
  version: "0.1.0"
  domain: language
  triggers: cpp, c++ style, cpp-base, coding-guidelines
  role: foundation
  scope: implementation
  output-format: code
---

# cpp-base

轻量级、可执行的 C++ 基础规范。目标是为团队提供可自动化检查的编码约定、常用场景模板与 PR 检查表。

## 核心工作流
1. 遵循风格（clang-format / clang-tidy）并通过 CI 校验。
2. 使用 RAII 与明确所有权（优先 `std::unique_ptr`）。
3. 异常与错误处理遵循团队约定（见 `references/errors-and-exceptions.md`）。
4. 所有变更必须提供单元测试与构建配置变更（必要时）。
5. **交付前清理**：任务完成后必须清理所有中间产物（build/、build.old/、*.broken/、_deps/、临时文件），仅保留最终源码（include/、src/）、测试（tests/）、CMakeLists.txt 和 README.md。

## Reference Guide

根据上下文加载详细指导

| Topic | Reference | Load When |
|-------|-----------|-----------|
| Modern C++ Features | `references/modern-cpp.md` | C++20/23 features, concepts, ranges, coroutines |
| Template Metaprogramming | `references/templates.md` | Variadic templates, SFINAE, type traits, CRTP |
| Memory & Performance | `references/memory-performance.md` | Allocators, SIMD, cache optimization, move semantics |
| Concurrency | `references/concurrency.md` | Atomics, lock-free structures, thread pools, coroutines |
| Build & Tooling | `references/build-tools.md` | CMake, sanitizers, static analysis, testing |
| Error Handling | `references/errors-and-exceptions.md` | Exceptions, error codes, std::expected, noexcept |
| Coding Style & Logging | `references/.clang-format` | Formatting config, naming conventions, logging rules |
| PR Checklist | `references/pr-checklist.md` | Pre-merge review, CI gates, safety checks |

## Scene Routing

根据当前任务场景，按需加载对应 reference：

| 场景 | 加载文件 | 备注 |
|------|---------|------|
| 新建项目/配置构建工具链 | `.clang-format` + `build-tools.md` | 格式化配置先行 |
| 写业务逻辑/功能代码 | `modern-cpp.md` | C++17/20 惯用法 |
| 涉及并发/多线程 | `concurrency.md` | 原子操作、线程池、无锁结构 |
| 性能优化/内存管理 | `memory-performance.md` | 分配器、缓存对齐、SIMD |
| 模板/泛型编程 | `templates.md` | SFINAE、concepts、type traits |
| 错误处理设计 | `errors-and-exceptions.md` | 异常 vs error_code vs expected |
| 提交/合入前自检 | `pr-checklist.md` | 逐项检查清单 |

## Constraints

### MUST DO

- 优先遵循 clang-format 配置。
- 遵循 C++ Core Guidelines。
- 使用 RAII 管理资源。
- 总是引入 fmt ，并代替标准库使用。
- 总是引入google test写测试。
- 使用带类型推导的 auto。
- 优先使用 `std::unique_ptr` 和 `std::shared_ptr`。
- 编写常量正确的代码；使用 `constexpr`/`noexcept` 合理标注性能敏感代码。

### MUST NOT DO

- 在公共 API 中使用 `using namespace std`。
- 使用原始的 `new`/`delete`（优先使用智能指针）。
- 忽略编译器警告。
- 不一致地混用异常和错误码模式。
- 使用 C 风格转换（应使用 static_cast 等）。
- 对昂贵类型跳过移动语义。
- 交付后遗留中间产物（build 目录、broken 副本、临时文件）；仅保留最终源码、测试、构建配置和文档。

## Key Patterns

### Concept Definition (C++20)
```cpp
// Define a reusable, self-documenting constraint
template<typename T>
concept Numeric = std::integral<T> || std::floating_point<T>;

template<Numeric T>
T clamp(T value, T lo, T hi) {
    return std::clamp(value, lo, hi);
}
```

### RAII Resource Wrapper
```cpp
// Wraps a raw handle; no manual cleanup needed at call sites
class FileHandle {
public:
    explicit FileHandle(const char* path)
        : handle_(std::fopen(path, "r")) {
        if (!handle_) throw std::runtime_error("Cannot open file");
    }
    ~FileHandle() { if (handle_) std::fclose(handle_); }

    // Non-copyable, movable
    FileHandle(const FileHandle&) = delete;
    FileHandle& operator=(const FileHandle&) = delete;
    FileHandle(FileHandle&& other) noexcept
        : handle_(std::exchange(other.handle_, nullptr)) {}

    std::FILE* get() const noexcept { return handle_; }
private:
    std::FILE* handle_;
};
```

### Smart Pointer Ownership
```cpp
// Prefer make_unique / make_shared; avoid raw new/delete
auto buffer = std::make_unique<std::array<std::byte, 4096>>();

// Shared ownership only when genuinely needed
auto config = std::make_shared<Config>(parseArgs(argc, argv));
```

### Error Handling (std::expected - C++23)
```cpp
#include <expected>
#include <string>

enum class ParseError { invalid_format, out_of_range, empty_input };

// Prefer std::expected for recoverable errors; exceptions for invariant violations
std::expected<int, ParseError> parseInt(std::string_view sv) {
    if (sv.empty()) return std::unexpected(ParseError::empty_input);
    // ... parsing logic ...
    return value;
}

// Usage: monadic chaining
auto result = parseInt(input)
    .and_then(validateRange)
    .transform([](int v) { return v * 2; })
    .or_else([](ParseError e) { /* handle error */ });
```

### Thread Pool Usage
```cpp
// Submit work; futures handle result retrieval and synchronization
ThreadPool pool{std::thread::hardware_concurrency()};

auto future = pool.submit([]() -> int {
    // Expensive computation
    return heavyWork();
});

// Non-blocking check or blocking wait
if (future.wait_for(100ms) == std::future_status::ready) {
    auto result = future.get();
}

// Graceful shutdown: pool.join() drains pending tasks before returning
```

### Range Adaptor Pipeline (C++20)
```cpp
#include <ranges>
#include <vector>

// Declarative data transformation; lazy evaluation, zero overhead
std::vector<int> values = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};

auto result = values
    | std::views::filter([](int n) { return n % 2 == 0; })
    | std::views::transform([](int n) { return n * n; })
    | std::views::take(3);

// result: [4, 16, 36] — computed lazily on iteration
```

## 输出模板

实现 C++ 功能时，应提供：
1.包含接口和模板的头文件
2.实现文件（必要时）
3.CMakeLists.txt 更新（若适用）
4.演示用法的测试文件
5.简要说明设计决策和性能特性
