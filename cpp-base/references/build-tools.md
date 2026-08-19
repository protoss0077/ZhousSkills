# Build Systems and Tools

## 环境\&构建工具

如果用户没有特别说明，询问用户当前的编译环境和采用的工具；

默认位于 windows 平台；编译器使用 MSVC；构建工具采用 cmake；

在用户确认的情况下检测当前项目的目录结构；
推荐的项目目录结构：
proj_dir/
|- build         # build directory
|- resources     # Resources, data, configuration directory
|- include       # header files directory
|- src           # source code files directory
|- tests         # test file directory
|- third_party   # Third-party library directory
|- ...           # README.md or .git or .gitignore or config and other files

如果用户使用其他包管理工具例如 vcpkg conan 等，根据实际情况给出建议。“构建工具模板”一节不再适用。

## 构建工具模板

根据具体编译环境和其他特殊要求相应调整。

### Modern CMake

```cmake
cmake_minimum_required(VERSION 3.24)
project(MyProject VERSION 1.0.0 LANGUAGES CXX)

# ---- Options ----
option(AUTO_UPDATE_THIRD_PARTY "Always fetch latest versions of fmt & googletest from remote" OFF)

# Set C++ standard
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Compiler warnings
if(MSVC)
    add_compile_options(/W4 /WX)
else()
    add_compile_options(-Wall -Wextra -Wpedantic -Werror)
endif()

# ============================================================
# FetchContent
# ============================================================
include(FetchContent)

# ============================================================
# Helper function: resolve required dependency (must succeed)
# ============================================================
function(resolve_required_dependency name dir repo_url baseline_tag use_latest latest_branch)
    set(local_path "${CMAKE_CURRENT_SOURCE_DIR}/third_party/${dir}")

    if(use_latest)
        message(STATUS "[${name}] Fetching latest (${latest_branch}) into ${local_path}")
        FetchContent_Declare(${name}
            GIT_REPOSITORY ${repo_url}
            GIT_TAG        ${latest_branch}
            GIT_SHALLOW    TRUE
            SOURCE_DIR     "${local_path}"
        )
        FetchContent_MakeAvailable(${name})
        if(NOT ${name}_POPULATED)
            message(FATAL_ERROR "[${name}] Failed to fetch latest. Check network or place source in third_party/${dir}")
        endif()
    else()
        if(EXISTS "${local_path}/CMakeLists.txt")
            message(STATUS "[${name}] Using local source at ${local_path}")
            add_subdirectory("${local_path}" EXCLUDE_FROM_ALL)
        else()
            message(STATUS "[${name}] Local not found, fetching baseline ${baseline_tag} into ${local_path}")
            FetchContent_Declare(${name}
                GIT_REPOSITORY ${repo_url}
                GIT_TAG        ${baseline_tag}
                GIT_SHALLOW    TRUE
                SOURCE_DIR     "${local_path}"
            )
            FetchContent_MakeAvailable(${name})
            if(NOT ${name}_POPULATED)
                message(FATAL_ERROR "[${name}] Failed to fetch ${baseline_tag}. Check network or place source in third_party/${dir}")
            endif()
        endif()
    endif()
endfunction()

# ============================================================
# Helper function: resolve optional dependency (may fail gracefully)
# ============================================================
function(resolve_optional_dependency name dir repo_url baseline_tag use_latest latest_branch result_var)
    set(local_path "${CMAKE_CURRENT_SOURCE_DIR}/third_party/${dir}")

    if(use_latest)
        message(STATUS "[${name}] Fetching latest (${latest_branch}) into ${local_path}")
        FetchContent_Declare(${name}
            GIT_REPOSITORY ${repo_url}
            GIT_TAG        ${latest_branch}
            GIT_SHALLOW    TRUE
            SOURCE_DIR     "${local_path}"
        )
        FetchContent_MakeAvailable(${name})
        if(${name}_POPULATED)
            set(${result_var} TRUE PARENT_SCOPE)
        else()
            message(WARNING "[${name}] Failed to fetch latest. Benchmark disabled.")
            set(${result_var} FALSE PARENT_SCOPE)
        endif()
    else()
        if(EXISTS "${local_path}/CMakeLists.txt")
            message(STATUS "[${name}] Using local source at ${local_path}")
            add_subdirectory("${local_path}" EXCLUDE_FROM_ALL)
            set(${result_var} TRUE PARENT_SCOPE)
        else()
            message(STATUS "[${name}] Local not found, fetching baseline ${baseline_tag} into ${local_path}")
            FetchContent_Declare(${name}
                GIT_REPOSITORY ${repo_url}
                GIT_TAG        ${baseline_tag}
                GIT_SHALLOW    TRUE
                SOURCE_DIR     "${local_path}"
            )
            FetchContent_MakeAvailable(${name})
            if(${name}_POPULATED)
                set(${result_var} TRUE PARENT_SCOPE)
            else()
                message(WARNING "[${name}] Failed to fetch ${baseline_tag}. Benchmark disabled.")
                set(${result_var} FALSE PARENT_SCOPE)
            endif()
        endif()
    endif()
endfunction()

# ============================================================
# Resolve fmt (required)
# ============================================================
resolve_required_dependency(
    fmt         fmt
    https://github.com/fmtlib/fmt.git
    12.2.0
    ${REQUIRED_THIRD_LATEST}
    master
)

# ============================================================
# Resolve googletest (required)
# ============================================================
# Must set these BEFORE add_subdirectory
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
set(INSTALL_GTEST OFF CACHE BOOL "" FORCE)
set(BUILD_GMOCK ON CACHE BOOL "" FORCE)

resolve_required_dependency(
    googletest  googletest
    https://github.com/google/googletest.git
    v1.18.0
    ${REQUIRED_THIRD_LATEST}
    main
)

# ============================================================
# Project library & app
# ============================================================
add_library(mylib
    src/mylib.cpp
    include/mylib.h
)
target_include_directories(mylib
    PUBLIC
        $<BUILD_INTERFACE:${CMAKE_CURRENT_SOURCE_DIR}/include>
        $<INSTALL_INTERFACE:include>
    PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/src
)
target_compile_features(mylib PUBLIC cxx_std_20)
target_link_libraries(mylib PUBLIC fmt::fmt)

add_executable(myapp src/main.cpp)
target_link_libraries(myapp PRIVATE mylib)

# ============================================================
# Tests
# ============================================================
enable_testing()
add_subdirectory(tests)

# ============================================================
# Install
# ============================================================
include(GNUInstallDirs)
install(TARGETS mylib myapp
    EXPORT MyProjectTargets
    LIBRARY DESTINATION ${CMAKE_INSTALL_LIBDIR}
    ARCHIVE DESTINATION ${CMAKE_INSTALL_LIBDIR}
    RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR}
)
install(DIRECTORY include/
    DESTINATION ${CMAKE_INSTALL_INCLUDEDIR}
)
```

### Sanitizers

该节主要针对 gcc/clang
如果用户需要动态分析，根据传入参数启用

```cmake
# -----------------------------------------------
# Sanitizer flags (only for GCC/Clang)
# -----------------------------------------------
if(NOT MSVC)
    # Define flag variables for each sanitizer type
    set(CMAKE_CXX_FLAGS_ASAN
        "-g -O1 -fsanitize=address -fno-omit-frame-pointer"
        CACHE STRING "Flags for ASan build")
    set(CMAKE_CXX_FLAGS_UBSAN
        "-g -O1 -fsanitize=undefined -fno-omit-frame-pointer"
        CACHE STRING "Flags for UBSan build")
    set(CMAKE_CXX_FLAGS_TSAN
        "-g -O1 -fsanitize=thread -fno-omit-frame-pointer"
        CACHE STRING "Flags for TSan build")
    set(CMAKE_CXX_FLAGS_MSAN
        "-g -O1 -fsanitize=memory -fno-omit-frame-pointer"
        CACHE STRING "Flags for MSan build")

    # Apply flags based on CMAKE_BUILD_TYPE
    if(CMAKE_BUILD_TYPE STREQUAL "ASAN")
        set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} ${CMAKE_CXX_FLAGS_ASAN}")
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -fsanitize=address")
    elseif(CMAKE_BUILD_TYPE STREQUAL "UBSAN")
        set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} ${CMAKE_CXX_FLAGS_UBSAN}")
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -fsanitize=undefined")
    elseif(CMAKE_BUILD_TYPE STREQUAL "TSAN")
        set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} ${CMAKE_CXX_FLAGS_TSAN}")
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -fsanitize=thread")
    elseif(CMAKE_BUILD_TYPE STREQUAL "MSAN")
        set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} ${CMAKE_CXX_FLAGS_MSAN}")
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -fsanitize=memory")
    endif()
else()
    # MSVC: only ASan is supported (since VS 2019 16.9)
    if(CMAKE_BUILD_TYPE STREQUAL "ASAN")
        set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} /fsanitize=address /Zi /Od")
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} /fsanitize=address")
        message(STATUS "MSVC ASan enabled")
    endif()
endif()
```

使用方式：
- GCC/Clang
```bash
cmake -B build -DCMAKE_BUILD_TYPE=ASAN
cmake --build build
```
- MSVC
```bash
cmake -B build -DCMAKE_BUILD_TYPE=ASAN
cmake --build build
```

### Static Analysis

```yaml
# .clang-tidy configuration
---
Checks: >
  *,
  -fuchsia-*,
  -google-*,
  -llvm-*,
  -modernize-use-trailing-return-type,
  -readability-identifier-length

WarningsAsErrors: '*'

CheckOptions:
  - key: readability-identifier-naming.ClassCase
    value: CamelCase
  - key: readability-identifier-naming.FunctionCase
    value: lower_case
  - key: readability-identifier-naming.VariableCase
    value: lower_case
  - key: readability-identifier-naming.ConstantCase
    value: UPPER_CASE
  - key: readability-identifier-naming.MemberCase
    value: lower_case
  - key: readability-identifier-naming.MemberSuffix
    value: '_'
  - key: modernize-use-nullptr.NullMacros
    value: 'NULL'
```

```bash
# Run clang-tidy
clang-tidy src/*.cpp -p build/
```

### Testing with GoogleTest

```cpp
#include <gtest/gtest.h>
#include <gmock/gmock.h>
#include "calculator.h"

class CalculatorTest : public ::testing::Test {
protected:
    void SetUp() override {
        calc = std::make_unique<Calculator>();
    }

    void TearDown() override {
        calc.reset();
    }

    std::unique_ptr<Calculator> calc;
};

TEST_F(CalculatorTest, Addition) {
    EXPECT_EQ(calc->add(2, 3), 5);
    EXPECT_EQ(calc->add(-1, 1), 0);
}

TEST_F(CalculatorTest, Division) {
    EXPECT_DOUBLE_EQ(calc->divide(10, 2), 5.0);
    EXPECT_THROW(calc->divide(10, 0), std::invalid_argument);
}

// Parameterized tests
class AdditionTest : public ::testing::TestWithParam<std::tuple<int, int, int>> {};

TEST_P(AdditionTest, ValidAddition) {
    auto [a, b, expected] = GetParam();
    Calculator calc;
    EXPECT_EQ(calc.add(a, b), expected);
}

INSTANTIATE_TEST_SUITE_P(
    AdditionSuite,
    AdditionTest,
    ::testing::Values(
        std::make_tuple(1, 2, 3),
        std::make_tuple(-1, -2, -3),
        std::make_tuple(0, 0, 0)
    )
);

// Mock objects
class MockDatabase : public Database {
public:
    MOCK_METHOD(void, connect, (const std::string&), (override));
    MOCK_METHOD(std::string, query, (const std::string&), (override));
    MOCK_METHOD(void, disconnect, (), (override));
};

TEST(ServiceTest, UsesDatabase) {
    MockDatabase mock_db;
    EXPECT_CALL(mock_db, connect("localhost"))
        .Times(1);
    EXPECT_CALL(mock_db, query("SELECT *"))
        .WillOnce(::testing::Return("result"));

    Service service(mock_db);
    service.process();
}
```

### 性能测试

如果用户明确需要性能测试，集成 googlebenchmark
在主cmake中添加下面的样板代码，根据情况调整

```cmake
# ...
# ============================================================
# Resolve googlebenchmark (optional)
# 结合之前的 cmake 函数定义
# ============================================================
set(MYPROJ_BENCHMARK_AVAILABLE FALSE)

if(PERFORMANCE_PROFILING)
    set(BENCHMARK_ENABLE_TESTING OFF CACHE BOOL "" FORCE)
    set(BENCHMARK_ENABLE_INSTALL OFF CACHE BOOL "" FORCE)

    resolve_optional_dependency(
        googlebenchmark  googlebenchmark
        https://github.com/google/benchmark.git
        v1.9.5
        ${REQUIRED_THIRD_LATEST}
        main
        MYPROJ_BENCHMARK_AVAILABLE
    )
endif()
# ...
```




