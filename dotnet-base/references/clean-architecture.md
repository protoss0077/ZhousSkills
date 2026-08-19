# Clean Architecture — 分层架构规范

> Clean Architecture 不是装饰——它决定了你的代码在 3 年后是还能加需求，还是只能重写。

## 分层结构

```
Solution/
├── src/
│   ├── Domain/              # 核心业务：实体、值对象、领域异常
│   ├── Application/         # 用例：CQRS Commands/Queries、DTO、接口
│   ├── Infrastructure/      # 实现：EF Core、外部服务、DI 注册
│   └── WebApi/              # 入口：端点、中间件、过滤器、Program.cs
└── tests/
    ├── Domain.UnitTests/
    ├── Application.UnitTests/
    └── WebApi.IntegrationTests/
```

## 依赖规则

```
WebApi → Application ← Infrastructure
             ↑
           Domain

- Domain：零依赖，纯 C# 类型
- Application：仅依赖 Domain，定义接口
- Infrastructure：依赖 Application，实现接口
- WebApi：依赖 Application + Infrastructure（仅 DI 注册时）
```

```csharp
// Domain 层——零外部依赖
namespace Domain.Entities;
public class Product { /* 实体，领域逻辑 */ }
public class Order { /* 实体 */ }

// Application 层——定义接口，不实现
namespace Application.Common.Interfaces;
public interface IProductRepository
{
    Task<Product?> GetByIdAsync(int id, CancellationToken ct);
    Task<IReadOnlyList<Product>> GetAllAsync(CancellationToken ct);
    Task<Product> AddAsync(Product product, CancellationToken ct);
}

// Infrastructure 层——实现接口
namespace Infrastructure.Persistence.Repositories;
public class ProductRepository(AppDbContext db) : IProductRepository
{
    public async Task<Product?> GetByIdAsync(int id, CancellationToken ct) =>
        await db.Products.FindAsync(new object[] { id }, ct);
}
```

## CQRS with MediatR

### Commands（写操作）

```csharp
// Application/Products/Commands/CreateProduct/CreateProductCommand.cs
public record CreateProductCommand(
    string Name,
    string Description,
    decimal Price,
    int CategoryId
) : IRequest<ProductDto>;

// Application/Products/Commands/CreateProduct/CreateProductCommandHandler.cs
public sealed class CreateProductCommandHandler(
    IApplicationDbContext db,
    IMapper mapper) : IRequestHandler<CreateProductCommand, ProductDto>
{
    public async Task<ProductDto> Handle(
        CreateProductCommand request, CancellationToken ct)
    {
        var product = Product.Create(
            request.Name, request.Description, request.Price, request.CategoryId);

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        return mapper.Map<ProductDto>(product);
    }
}

// Application/Products/Commands/CreateProduct/CreateProductCommandValidator.cs
public class CreateProductCommandValidator : AbstractValidator<CreateProductCommand>
{
    public CreateProductCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Price).GreaterThan(0).LessThan(1_000_000);
        RuleFor(x => x.CategoryId).GreaterThan(0);
    }
}
```

### Queries（读操作）

```csharp
// Application/Products/Queries/GetProduct/GetProductQuery.cs
public record GetProductQuery(int Id) : IRequest<ProductDto?>;

public sealed class GetProductQueryHandler(
    IApplicationDbContext db) : IRequestHandler<GetProductQuery, ProductDto?>
{
    public async Task<ProductDto?> Handle(GetProductQuery request, CancellationToken ct) =>
        await db.Products
            .AsNoTracking()
            .Where(p => p.Id == request.Id)
            .Select(p => new ProductDto(p.Id, p.Name, p.Description, p.Price, p.Category.Name))
            .FirstOrDefaultAsync(ct);
}
```

## MediatR Pipeline Behaviors

```csharp
// ✅ 验证行为——自动执行所有 Command 的验证器
public sealed class ValidationBehavior<TRequest, TResponse>(
    IEnumerable<IValidator<TRequest>> validators)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken ct)
    {
        if (!validators.Any()) return await next();

        var context = new ValidationContext<TRequest>(request);
        var results = await Task.WhenAll(
            validators.Select(v => v.ValidateAsync(context, ct)));

        var failures = results.SelectMany(r => r.Errors).Where(f => f is not null).ToList();
        if (failures.Count != 0)
            throw new ValidationException(failures);

        return await next();
    }
}

// ✅ 日志行为
public sealed class LoggingBehavior<TRequest, TResponse>(
    ILogger<LoggingBehavior<TRequest, TResponse>> logger)
    : IPipelineBehavior<TRequest, TResponse>
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken ct)
    {
        var name = typeof(TRequest).Name;
        logger.LogInformation("Handling {RequestName}", name);
        var sw = Stopwatch.StartNew();
        var response = await next();
        logger.LogInformation("Handled {RequestName} in {Elapsed}ms", name, sw.ElapsedMilliseconds);
        return response;
    }
}

// 注册
services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
services.AddTransient(typeof(IPipelineBehavior<,>), typeof(LoggingBehavior<,>));
```

## Domain 实体规范

```csharp
// ✅ 实体：私有 setter，工厂方法，领域逻辑
public class Product
{
    public int Id { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public decimal Price { get; private set; }
    public int CategoryId { get; private set; }
    public Category Category { get; private set; } = null!;
    public DateTime CreatedAt { get; private set; }
    public DateTime? UpdatedAt { get; private set; }

    private Product() { } // EF Core 需要

    public static Product Create(string name, string description, decimal price, int categoryId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(price, 0);

        return new Product
        {
            Name = name,
            Description = description,
            Price = price,
            CategoryId = categoryId,
            CreatedAt = DateTime.UtcNow
        };
    }

    public void Update(string name, string description, decimal price)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(price, 0);
        Name = name;
        Description = description;
        Price = price;
        UpdatedAt = DateTime.UtcNow;
    }
}

// ✅ 领域异常
public class DomainException(string message) : Exception(message);
public class NotFoundException(string entityName, object id)
    : DomainException($"{entityName} with id '{id}' was not found.");
```

## DTO 隔离

```csharp
// ✅ DTO 使用 record——不可变、值相等
public record ProductDto(int Id, string Name, string Description, decimal Price, string CategoryName);
public record CreateProductRequest(string Name, string Description, decimal Price, int CategoryId);
public record UpdateProductRequest(string Name, string Description, decimal Price);

// ❌ 禁止直接暴露 Domain Entity
app.MapGet("/api/products/{id}", async (int id, AppDbContext db) =>
{
    var product = await db.Products.FindAsync(id);
    return Results.Ok(product); // ❌ 暴露了导航属性、内部状态
});
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 业务逻辑在 Controller/Endpoint | 无法复用和测试 | Application 层 Handler |
| 直接暴露 Domain Entity | 泄露内部结构 | DTO / record 隔离 |
| 没有领域异常类型 | 异常处理混乱 | `NotFoundException`、`DomainException` |
| Application 层依赖 Infrastructure | 违反依赖倒置 | 接口在 Application，实现在 Infrastructure |
| Handler 里写验证逻辑 | 重复、散落 | FluentValidation + PipelineBehavior |
| 没有 CancellationToken 传递 | 无法优雅停机 | 所有 async 方法传 ct |
