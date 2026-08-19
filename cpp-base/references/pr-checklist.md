# PR 检查表

> 所有 PR 合入主干前必须逐项过一遍。CI 能自动检查的项应配置为 CI gate，不依赖人工。

## 构建与编译

- [ ] 在目标编译器 (GCC 12+ / Clang 15+ / MSVC 19.35+) 上编译通过
- [ ] `-Wall -Wextra -Werror` 零警告
- [ ] Debug 和 Release 配置均验证
- [ ] `CMakeLists.txt` 已更新（新增/移除源文件、依赖变更）
- [ ] 无遗留 `#pragma message("TODO")` 或 `#warning`

## 代码风格

- [ ] 通过 `clang-format` 格式化（配置见 `references/.clang-format`）
- [ ] `clang-tidy` 静态分析通过（无新增 warning）
- [ ] 无 C 风格转换（使用 `static_cast` / `reinterpret_cast` 等）
- [ ] 无 `using namespace std;` 出现在头文件或公共 API 中
- [ ] 命名符合团队约定（见下）

## 快速命名检查

| 类别 | 规则 | 示例 |
|------|------|------|
| 类/结构体 | PascalCase | `ThreadPool`, `ByteBuffer` |
| 函数/方法 | camelCase | `processData()`, `getItems()` |
| 局部变量 | camelCase | `itemCount`, `bufferSize` |
| 成员变量 | camelCase + `_` 后缀 | `handle_`, `size_` |
| 常量/枚举值 | `k` + PascalCase | `kMaxRetries`, `kDefaultPort` |
| constexpr | `k` + PascalCase | `kPi`, `kBufferSize` |
| 命名空间 | 小写 | `net`, `core::utils` |
| 模板参数 | `T` 前缀 PascalCase | `TValue`, `TAllocator` |
| 文件/头文件 | kebab-case | `thread-pool.h`, `byte-buffer.cpp` |

## 测试

- [ ] 新增功能有对应 GoogleTest 测试用例
- [ ] Bug 修复包含回归测试
- [ ] 测试在 CI 环境全部通过
- [ ] 测试不依赖执行顺序，可重复运行
- [ ] 无 `#ifdef` 跳过测试（改用 `GTEST_SKIP()`）

## 内存与资源安全

- [ ] 无裸 `new` / `delete`（使用智能指针或容器）
- [ ] RAII 管理所有资源（文件句柄、锁、连接等）
- [ ] 无悬挂引用或指针（检查 ASan 报告）
- [ ] 移动语义正确使用（`std::move` 仅用于局部变量或函数参数）
- [ ] 无内存泄漏（检查 Valgrind / ASan/LSan）

## 异常安全

- [ ] 公共 API 明确异常安全级别（至少 basic guarantee）
- [ ] `noexcept` 标注正确（swap、move、析构等）
- [ ] 无 `catch (...)` 吞掉异常（除非有明确文档说明）
- [ ] 错误处理策略一致（不混用异常和 error_code）

## 并发安全

- [ ] 共享可变状态有同步机制（mutex / atomic）
- [ ] 无 data race（检查 TSan 报告）
- [ ] 无死锁风险（锁序一致或 `std::lock` 多锁）
- [ ] `std::atomic` 使用正确的 `memory_order`

## 文档

- [ ] 公共 API 有 Doxygen 风格注释
- [ ] 设计决策记录在 commit message 或文档中
- [ ] 已更新 README（如有架构变更）
- [ ] 新增 CMake 选项有说明

## 性能（可选，性能敏感代码必检）

- [ ] 无不必要的拷贝（检查 move 语义、`const&` 传参）
- [ ] 热路径无隐式分配（检查 allocator / container 行为）
- [ ] 无性能反模式（如循环内 `std::endl`、`% N` 取模等）
- [ ] Benchmark 无明显回退（如有 benchmark 框架）

## 合规

- [ ] 无硬编码密钥、密码、Token
- [ ] 第三方依赖许可证兼容
- [ ] 无未授权的 `system()` / `exec()` 调用
