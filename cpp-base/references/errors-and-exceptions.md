# Error Handling and Exceptions

## Decision Matrix

| Scenario | Strategy | Rationale |
|----------|----------|-----------|
| Exceptional, unrecoverable errors | Exception | Caller cannot reasonably handle; propagate and terminate |
| Expected, recoverable failures | Error code / `std::expected` | Normal control flow; caller handles explicitly |
| Low-level / no-throw APIs | Error code + output param | Compatible with `noexcept` and C interop |
| C++23 projects | `std::expected<T, E>` | Monadic error handling, no exceptions |
| Performance-critical paths | Error code or `std::expected` | Avoid exception overhead in hot paths |

**General rule**: Use exceptions for *exceptional* situations. Use error codes or `std::expected` for *expected* failures. Never mix both in the same function.

## Exception Handling

```cpp
#include <stdexcept>
#include <fmt/core.h>

// Define domain-specific exception hierarchy
class AppError : public std::runtime_error {
public:
    explicit AppError(const std::string& msg) : std::runtime_error(msg) {}
};

class FileError : public AppError {
    std::string path_;
public:
    FileError(const std::string& path, const std::string& reason)
        : AppError(fmt::format("File error '{}': {}", path, reason))
        , path_(path) {}

    const std::string& path() const noexcept { return path_; }
};

class NetworkError : public AppError {
    int error_code_;
public:
    NetworkError(int code, const std::string& msg)
        : AppError(fmt::format("Network error {}: {}", code, msg))
        , error_code_(code) {}

    int error_code() const noexcept { return error_code_; }
};

// Throw with context
std::string read_config(const std::string& path) {
    std::ifstream file(path);
    if (!file) {
        throw FileError(path, "cannot open");
    }
    return {std::istreambuf_iterator<char>(file), {}};
}
```

## Error Code Pattern

```cpp
#include <system_error>
#include <fmt/core.h>

// Define custom error category
enum class ParseError {
    Success = 0,
    InvalidFormat,
    MissingField,
    OutOfRange,
};

class ParseErrorCategory : public std::error_category {
public:
    const char* name() const noexcept override { return "ParseError"; }

    std::string message(int ev) const override {
        switch (static_cast<ParseError>(ev)) {
            case ParseError::Success:        return "Success";
            case ParseError::InvalidFormat:  return "Invalid format";
            case ParseError::MissingField:   return "Missing required field";
            case ParseError::OutOfRange:     return "Value out of range";
            default:                         return "Unknown error";
        }
    }
};

const std::error_category& parse_error_category() {
    static ParseErrorCategory instance;
    return instance;
}

std::error_code make_error_code(ParseError e) {
    return {static_cast<int>(e), parse_error_category()};
}

// Register for implicit conversion
template<> struct std::is_error_code_enum<ParseError> : std::true_type {};

// Usage
struct ParseResult {
    int value;
    std::error_code error;
};

ParseResult parse_int(std::string_view sv) {
    if (sv.empty()) return {0, ParseError::MissingField};
    try {
        size_t pos;
        int val = std::stoi(std::string(sv), &pos);
        if (pos != sv.size()) return {val, ParseError::InvalidFormat};
        return {val, ParseError::Success};
    } catch (...) {
        return {0, ParseError::OutOfRange};
    }
}
```

## std::expected (C++23)

```cpp
#include <expected>
#include <string>
#include <fmt/core.h>

// Error type
struct ConfigError {
    std::string message;
    int line = 0;
};

// Return expected on success, ConfigError on failure
std::expected<int, ConfigError> parse_port(std::string_view value) {
    if (value.empty()) {
        return std::unexpected(ConfigError{"Port value is empty"});
    }
    try {
        size_t pos;
        int port = std::stoi(std::string(value), &pos);
        if (pos != value.size()) {
            return std::unexpected(ConfigError{fmt::format("Trailing chars in '{}'", value), 0});
        }
        if (port < 1 || port > 65535) {
            return std::unexpected(ConfigError{fmt::format("Port {} out of range", port), 0});
        }
        return port;
    } catch (...) {
        return std::unexpected(ConfigError{"Not a number", 0});
    }
}

// Monadic chaining
std::expected<std::string, ConfigError> build_connection_string(
    std::string_view host, std::string_view port_str) {

    return parse_port(port_str)
        .and_then([&](int port) -> std::expected<std::string, ConfigError> {
            return fmt::format("{}:{}", host, port);
        });
}

// Usage
auto result = build_connection_string("localhost", "8080");
if (result) {
    fmt::print("Connection: {}\n", *result);
} else {
    fmt::print("Error: {}\n", result.error().message);
}
```

## Exception Safety Guarantees

```cpp
// Three levels of exception safety:

// 1. No-throw guarantee (strongest) - never throws
//    Use for: destructors, move operations, swap, noexcept functions
class Buffer {
    std::unique_ptr<int[]> data_;
    size_t size_;
public:
    // Move constructor: must be noexcept for std::vector reallocation
    Buffer(Buffer&& other) noexcept
        : data_(std::move(other.data_)), size_(other.size_) {
        other.size_ = 0;
    }

    // Swap: should always be noexcept
    friend void swap(Buffer& a, Buffer& b) noexcept {
        using std::swap;
        swap(a.data_, b.data_);
        swap(a.size_, b.size_);
    }
};

// 2. Strong guarantee (transactional) - operation succeeds or state is unchanged
class Account {
    int balance_ = 0;
    mutable std::mutex mtx_;
public:
    // Strong guarantee: if transfer fails, balance is unchanged
    void withdraw(int amount) {
        std::lock_guard lock(mtx_);
        if (amount > balance_) {
            throw std::runtime_error("Insufficient funds");
            // balance_ is unchanged - strong guarantee
        }
        balance_ -= amount;
    }
};

// 3. Basic guarantee (weakest acceptable) - invariants preserved, no leaks
class FileProcessor {
    std::unique_ptr<std::FILE, decltype(&std::fclose)> file_;
    std::vector<std::string> lines_;
public:
    // Basic guarantee: if read fails, file_ is still valid, no memory leaked
    // But lines_ may be partially filled
    void read_all(const std::string& path) {
        file_.reset(std::fopen(path.c_str(), "r"));
        if (!file_) throw std::runtime_error("Cannot open file");

        lines_.clear();  // If this throws, file_ will still be closed by destructor
        char buf[1024];
        while (std::fgets(buf, sizeof(buf), file_.get())) {
            lines_.emplace_back(buf);  // If this throws, file_ still cleaned up
        }
    }
};
```

## noexcept Guidelines

```cpp
// Mark noexcept when:
// 1. The function genuinely cannot throw
// 2. If it throws, the program should terminate (unrecoverable)
// 3. It's a move constructor/assignment, swap, or destructor

// DO mark noexcept:
class Widget {
    int value_;
public:
    Widget(Widget&& other) noexcept : value_(other.value_) {}  // Move
    Widget& operator=(Widget&& other) noexcept {  // Move assign
        value_ = other.value_;
        return *this;
    }
    friend void swap(Widget& a, Widget& b) noexcept {  // Swap
        using std::swap;
        swap(a.value_, b.value_);
    }
    ~Widget() noexcept = default;  // Destructor

    int value() const noexcept { return value_; }  // Simple getter
};

// DO NOT mark noexcept:
// - Functions that allocate memory (may throw std::bad_alloc)
// - Functions that call other potentially-throwing functions
// - Public API functions where caller should handle errors

// Conditional noexcept:
template<typename T>
void swap_elements(T& a, T& b) noexcept(noexcept(std::swap(a, b))) {
    std::swap(a, b);
}
```

## Team Convention Summary

| Rule | Applies When |
|------|-------------|
| Use `std::expected` for expected, recoverable failures | C++23 available |
| Use error codes (`std::error_code`) for C-compatible APIs | FFI / low-level |
| Use exceptions for exceptional, unrecoverable errors | Default for business logic |
| Never mix exception and error-code styles in the same function | Always |
| Mark move/swap/destructor `noexcept` | Always |
| Catch by `const&`, never by value or `...` (unless rethrowing) | Always |
| Provide domain-specific exception types | Public API |
| Log errors at the point where they are handled | Always |
