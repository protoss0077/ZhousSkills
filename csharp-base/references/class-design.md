# Class Design (AV1000)

| Rule | Guideline |
|------|-----------|
| [AV1000](https://csharpcodingguidelines.com/class-design-guidelines/#AV1000) | A class or interface should have a single, well-defined purpose (Single Responsibility Principle). |
| [AV1001](https://csharpcodingguidelines.com/class-design-guidelines/#AV1001) | Constructors should return a fully initialized, usable object without requiring extra property-setting afterward. |
| [AV1002](https://csharpcodingguidelines.com/class-design-guidelines/#AV1002) | Only pass to a constructor the dependencies that most or all methods need. |
| [AV1003](https://csharpcodingguidelines.com/class-design-guidelines/#AV1003) | Interfaces should be small, focused, and named to explain their role (Interface Segregation Principle). |
| [AV1004](https://csharpcodingguidelines.com/class-design-guidelines/#AV1004) | Expose extension points as interfaces, not base classes. |
| [AV1005](https://csharpcodingguidelines.com/class-design-guidelines/#AV1005) | Use interfaces to decouple classes, prevent bidirectional associations, and enable dependency injection. |
| [AV1008](https://csharpcodingguidelines.com/class-design-guidelines/#AV1008) | Avoid static classes except for extension method containers; they are hard to test and violate DI. |
| [AV1010](https://csharpcodingguidelines.com/class-design-guidelines/#AV1010) | Don't suppress compiler warning CS0114 using `new`; fix the design instead (breaks polymorphism). |
| [AV1011](https://csharpcodingguidelines.com/class-design-guidelines/#AV1011) | Honor the Liskov Substitution Principle: a derived type must be usable wherever its base type is expected. |
| [AV1013](https://csharpcodingguidelines.com/class-design-guidelines/#AV1013) | Don't refer to derived classes from a base class. |
| [AV1014](https://csharpcodingguidelines.com/class-design-guidelines/#AV1014) | Avoid exposing the objects a class depends on (Law of Demeter / "Don't talk to strangers"). |
| [AV1020](https://csharpcodingguidelines.com/class-design-guidelines/#AV1020) | Avoid bidirectional dependencies between classes or assemblies. |
| [AV1025](https://csharpcodingguidelines.com/class-design-guidelines/#AV1025) | Classes should have both state and behavior; avoid data-only or behavior-only splits. |
| [AV1026](https://csharpcodingguidelines.com/class-design-guidelines/#AV1026) | Protect internal state consistency: validate public inputs and guard invariants at construction and mutation. |


---

# 值类型 vs 引用类型选型深度指南

> CLR 有两种类型：引用类型（托管堆分配、GC 管理）和值类型（线程栈分配、无 GC 压力）。选型错误是性能问题的隐形根源。

## 选型决策树

```
类型需要继承其他类型吗？
  └─ 是 → 引用类型（class / record）
  └─ 否 ↓
需要被其他类型继承？
  └─ 是 → 引用类型（class）
  └─ 否 ↓
实例大小 ≤ 16 字节？
  └─ 否 → 引用类型（值类型作为参数传递时会整体复制，大 struct 反而更慢）
  └─ 是 ↓
类型是不可变的（immutable）？
  └─ 否 → 强烈建议改为引用类型（可变值类型是 bug 温床）
  └─ 是 ↓
→ 值类型（struct / record struct）
```

## struct 的约束与最佳实践

```csharp
// ✅ 正确的 struct 设计
public readonly struct Money : IEquatable<Money>
{
    public decimal Amount { get; }       // readonly 字段
    public string Currency { get; }      // 不可变

    public Money(decimal amount, string currency)
    {
        Amount = amount;
        Currency = currency;
    }

    // 必须实现 IEquatable<T> 避免装箱
    public bool Equals(Money other)
        => Amount == other.Amount && Currency == other.Currency;

    public override bool Equals(object? obj)
        => obj is Money other && Equals(other);

    public override int GetHashCode()
        => HashCode.Combine(Amount, Currency);
}

// ❌ 可变 struct（赋值语义陷阱）
public struct BadPoint  // 缺少 readonly
{
    public int X { get; set; }  // 可变属性
    public int Y { get; set; }
}
// 问题：
var p = new BadPoint { X = 1, Y = 2 };
var p2 = p;           // 复制！
p2.X = 99;            // p.X 不变（可能违反直觉）
```

### struct 必须遵守的规则

| 规则 | 原因 |
|------|------|
| 标记为 `readonly struct` | 防止意外修改副本，编译器强制不可变 |
| 所有字段标记 `readonly` | 确保值语义正确 |
| 实现 `IEquatable<T>` | 避免 `ValueType.Equals` 的反射+装箱开销 |
| 重写 `GetHashCode()` | `ValueType` 默认实现用反射，性能差 |
| 实例大小 ≤ 16 字节 | 超过后传参复制成本高于引用 |
| 不实现 `IDisposable` | 值类型的 Dispose 语义不可靠（副本问题） |
| 不作为 `async` 方法参数 | async 状态机会复制 struct，可能产生意外行为 |

## record vs class vs struct 选型指南

| 场景 | 推荐类型 | 理由 |
|------|----------|------|
| 不可变数据载体（DTO/事件） | `sealed record` | 值相等性、with 表达式、解构 |
| 高性能小值（坐标、金额） | `readonly record struct` | 零分配、值语义、值相等 |
| 有身份标识的领域实体 | `class` | 引用相等、可变、继承 |
| 需要继承层次结构 | `class`（或抽象基类） | struct 不能继承 |
| 配置对象 | `record`（init-only 属性） | 创建后不可变 |
| 服务/仓储/控制器 | `class` | 有状态行为、DI 注入 |

```csharp
// ✅ DTO：用 sealed record
public sealed record OrderDto(Guid Id, decimal Total, DateTime CreatedAt);

// ✅ 高性能小值：用 readonly record struct
public readonly record struct Coordinate(double Lat, double Lon);

// ✅ 领域实体：用 class + 身份标识
public class Order
{
    public Guid Id { get; init; }
    public OrderStatus Status { get; private set; }
    public void Approve() => Status = OrderStatus.Approved;
}

// ✅ C# 10+ record struct（值类型 record）
public readonly record struct Temperature(double Celsius)
{
    public double Fahrenheit => Celsius * 9 / 5 + 32;
}
```

### 规则
- 数据载体优先 `sealed record`，而非手写 POCO
- struct 必须 `readonly` 且 ≤ 16 字节
- 领域实体（有 Id、有行为、需要可变）用 `class`
- 永远不定义可变 struct（赋值语义导致 bug）
