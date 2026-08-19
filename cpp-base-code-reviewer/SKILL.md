---
name: cpp-base-code-reviewer
description: C++ 代码审查技能。基于 cpp-base 编码规范（C++17+），对 C++ 代码进行逻辑漏洞、潜在 bug、编码规范三个维度的系统化审查，输出带优先级、定位和修复建议的结构化报告。当用户提供 C++ 代码并要求审查、review、代码质量检查、安全检查、性能审查时使用。也适用于"帮我看看这段代码有什么问题"、"这段代码有没有 bug"、"review 一下"、"code review"、"代码审查"等表述。
metadata:
  author: Zhou
  version: "1.0.0"
  domain: code-review
  triggers: cpp review, code review, 代码审查, 代码审核, cpp审查
  role: reviewer
  scope: review
  output-format: report
  disable-model-invocation: true
---

# cpp-base Code Reviewer

基于 cpp-base 编码规范的 C++ 代码审查技能。审查逻辑漏洞、潜在 bug 和编码规范，输出结构化报告。

## 核心原则

- **只报真问题**。宁可漏报低优先级风格偏好，也不要报假阳性阻塞开发者。每条 issue 必须解释"为什么这是问题"以及"不改会导致什么后果"。
- **优先级驱动**。Critical 和 High 必须修复；Medium 建议修复；Low 和 Info 仅供参考。
- **给修复方案**。不只指出问题，给出具体修复代码片段。
- **尊重上下文**。如果代码有合理的特殊设计（如嵌入式场景下不使用智能指针），标注为 Info 而非 Critical。

## 审查工作流

1. **识别代码上下文**：确认 C++ 标准版本（C++17/20/23）、目标平台、项目类型。
2. **通读全貌**：先理解代码整体架构和设计意图，再深入细节。避免断章取义。
3. **按维度逐项审查**：依次检查逻辑正确性 → 内存安全 → 并发安全 → 异常安全 → 性能 → 编码规范。
4. **输出报告**：按优先级排序，每条 issue 包含分类、严重度、位置、描述、修复建议。

## 审查维度

### 维度 1：逻辑漏洞（Logic Flaws）

最优先检查。这类问题会导致程序行为与预期不符。

**检查清单：**

- **边界条件**：空容器、零值、负值、溢出、整数回绕。`size() - 1` 当 size 为 0 时下溢。
- **Off-by-one**：循环边界、substr 参数、数组索引。`<=` vs `<`、`<` vs `<=`。
- **短路求值依赖**：`if (ptr && ptr->valid())` 正确，但 `func(ptr, ptr->valid())` 参数求值顺序在 C++17 前未定义。
- **状态机/生命周期**：对象是否在正确状态被调用？move 后是否继续使用？迭代器是否失效后仍被访问？
- **比较错误**：浮点直接 `==` 比较、有符号/无符号混用比较、指针与 null 比较遗漏。
- **枚举遗漏**：switch 未覆盖所有枚举值且无 default。
- **隐式转换丢失**：`double → int` 截断、`int64 → int32` 溢出、`size_t → int` 负值。
- **资源竞争**：读写同一变量未同步（即使单线程也可能是回调/信号导致的重入）。
- **逻辑短路**：`&&` / `||` 中副作用被跳过。如 `if (flag && ++count > 0)` 当 flag 为 false 时 count 不递增。
- **未初始化**：成员变量在构造函数中未初始化、POD 类型局部变量使用前未赋值。

### 维度 2：潜在 Bug（Latent Bugs）

当前不一定触发，但条件变化后必然出问题的代码。

**检查清单：**

- **UB（Undefined Behavior）**：
  - 解引用 null / 悬空指针 / 已释放内存
  - 有符号整数溢出
  - 移位超出位宽（`1 << 32` 对 32 位 int）
  - 严格别名违规（`reinterpret_cast` 类型双关）
  - 数组越界（包括 `std::vector::operator[]` 无边界检查）
- **内存安全**：
  - 裸 `new`/`delete`（应使用智能指针或容器）
  - `delete` 后未置空（悬空指针）
  - 双重释放
  - 内存泄漏（异常路径遗漏释放）
  - `malloc`/`free` 混用 `new`/`delete`
- **异常安全**：
  - 构造函数中抛出异常但已分配资源未释放
  - `noexcept` 函数内部可能抛出异常（导致 `std::terminate`）
  - 异常路径破坏不变量（basic guarantee 违反）
  - catch 块吞掉异常不处理（`catch (...) {}`）
- **并发安全**：
  - Data race：共享可变状态无同步
  - 死锁：多锁未按一致顺序获取
  - `std::atomic` 使用 `memory_order_relaxed` 但依赖跨变量可见性
  - 条件变量虚假唤醒未检查（缺少 while 循环 + predicate）
  - 析构时 join 线程但未设停止标志（线程可能还在运行）
- **迭代器失效**：
  - 循环内 erase/insert 导致迭代器失效
  - 容器 rehash 后迭代器失效（`std::unordered_map` 插入触发 rehash）
- **对象生命周期**：
  - 引用/指针指向已销毁的局部变量
  - `std::string_view` / `std::span` 指向已释放的底层数据
  - Lambda 捕获引用但被引用对象先于 lambda 销毁

### 维度 3：编码规范（Coding Standards）

基于 cpp-base 规范（C++17+），参考 C++ Core Guidelines。

**命名规范：**

| 类别 | 规则 | 示例 |
|------|------|------|
| 类/结构体/枚举 | PascalCase | `ThreadPool`, `ByteBuffer` |
| 函数/方法 | camelCase | `processData()`, `getItems()` |
| 局部变量 | camelCase | `itemCount`, `bufferSize` |
| 成员变量 | camelCase + `_` 后缀 | `handle_`, `size_` |
| 常量/枚举值 | `k` + PascalCase | `kMaxRetries`, `kDefaultPort` |
| constexpr | `k` + PascalCase | `kPi`, `kBufferSize` |
| 命名空间 | 小写 | `net`, `core::utils` |
| 模板参数 | `T` 前缀 PascalCase | `TValue`, `TAllocator` |
| 文件 | kebab-case | `thread-pool.h` |

**关键规范检查：**

- **RAII**：所有资源（文件句柄、锁、连接、内存）必须通过 RAII 管理。禁止裸 `new`/`delete`。
- **所有权**：优先 `std::unique_ptr`；仅真正需要共享所有权时用 `std::shared_ptr`。使用 `std::make_unique`/`std::make_shared`。
- **auto**：使用带类型推导的 `auto`，但不牺牲可读性。
- **const 正确性**：不修改的引用参数用 `const T&`；不修改的成员方法标 `const`；常量用 `constexpr`/`const`。
- **noexcept**：swap、move 构造/赋值、析构函数必须标 `noexcept`。
- **禁止 `using namespace std;`**：尤其在头文件和公共 API 中。
- **禁止 C 风格转换**：使用 `static_cast`、`dynamic_cast`、`const_cast`、`reinterpret_cast`。
- **错误处理一致性**：不混用异常和 error_code 模式。同一模块/层次使用统一策略。
- **移动语义**：对昂贵类型正确使用 `std::move`，不跳过移动语义。
- **fmt 库**：优先使用 `fmt::format` 而非 `std::format`（除非编译器已完整支持 `<format>` 且 CMAKE_CXX_STANDARD >= 20）。
- **测试**：新功能必须有 GoogleTest 测试。
- **clang-format**：代码应通过 `.clang-format` 格式化。

## 输出格式

审查报告采用三级分类，输出到 `__code_review.md`（或用户指定位置），输出后等待开发者响应。

### 分级定义

| 级别 | 含义 | 开发者义务 |
|------|------|-----------|
| 漏洞 \| 严重BUG | 必定导致崩溃、数据损坏、安全漏洞或逻辑错误 | **必须采纳**，不修复不能合入 |
| 强建议 | 大概率引发问题或严重违反规范 | **除非有合理理由，否则应该采纳** |
| 建议 | 风格偏好、微小改进或可选优化 | **可以选择不采纳**，不阻塞合入 |

### 输出模板

```markdown
# Code Review Report

> 审查时间：YYYY-MM-DD
> 审查范围：<项目/模块名>
> C++ 标准：C++17/20/23

## 漏洞 | 严重BUG

<简要说明问题性质和整体影响>

涉及范围：
- `<目录/文件1>` L42-L58：<问题简述>
- `<目录/文件2>` L120：<问题简述>
- ...

修复方案：
<修复方案简述，含关键代码片段>

---

## 强建议

<简要说明为什么需要调整>

涉及范围：
- `<目录/文件1>` L15-L30：<问题简述>
- `<目录/文件3>` L200-L215：<问题简述>
- ...

调整方案：
<调整方案简述>

---

## 建议

<简要说明优化方向>

涉及范围：
- `<目录/文件2>` L88：<问题简述>
- `<目录/文件4>` L5-L12：<问题简述>
- ...

调整方案：
<调整方案简述>

---

## 审查结论

- 漏洞/BUG：X 项
- 强建议：Y 项
- 建议：Z 项
- 整体评价：<1-2 句>
```

### 输出规则

1. 报告输出到 `__code_review.md`，或由用户指定输出路径。
2. 如果某个级别没有问题，省略该级别段落（如无强建议则不输出"强建议"段）。
3. 涉及范围中多个文件并列列出，按目录/文件路径排序。
4. 每个问题必须给出可操作的修复/调整方案，不能只报问题不给方案。
5. 输出报告后**等待开发者响应**，开发者可选择采纳、反驳或请求讨论。

## 审查策略

- **先读后审**：通读全貌再深入细节，避免断章取义。
- **从严重到轻微**：先查 Critical/High，确保关键问题不遗漏。
- **关注变更影响**：如果是增量 review，重点关注新增/修改的代码路径。
- **不报风格噪音**：如果代码风格不完全符合规范但逻辑正确，最多报 Low/Info，不报 Medium 以上。
- **识别合理例外**：嵌入式、内核、驱动等场景可能有合理理由不使用 RAII/智能指针，标注 Info 而非报错。
- **代码量适配**：少于 50 行的代码片段全面审查；超过 500 行优先审查公共接口和关键路径。
