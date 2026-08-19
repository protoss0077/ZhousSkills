# Entity Framework Core — 数据访问规范

> EF Core 是 .NET 最常用的 ORM。用好了是利器，用错了是性能黑洞。N+1、客户端评估、DbContext 泄漏——每一个都能让生产环境崩溃。

## DbContext 配置

```csharp
// ✅ 通过 DI 注册，Scoped 生命周期
builder.Services.AddDbContext<AppDbContext>(options =>
{
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        sql =>
        {
            sql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName);
            sql.EnableRetryOnFailure(maxRetryCount: 3);
            sql.CommandTimeout(30);
        });
});

// ✅ DbContext 定义
public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Category> Categories => Set<Category>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
```

## Fluent API 配置

```csharp
// ✅ 使用 IEntityTypeConfiguration<T>——每个实体一个配置文件
public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Products");

        builder.HasKey(p => p.Id);

        builder.Property(p => p.Name)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(p => p.Description)
            .HasMaxLength(500);

        builder.Property(p => p.Price)
            .HasPrecision(18, 2);

        builder.HasOne(p => p.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(p => p.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(p => p.Name);
        builder.HasIndex(p => p.CategoryId);

        builder.Property(p => p.CreatedAt).IsRequired();
    }
}
```

## 查询优化

### 避免 N+1 查询

```csharp
// ❌ N+1：每个 Product 单独查询 Category
var products = await db.Products.ToListAsync(); // 1 次
foreach (var p in products)
{
    await db.Entry(p).Reference(p => p.Category).LoadAsync(); // N 次！
}

// ✅ Eager Loading：Include 一次查完
var products = await db.Products
    .Include(p => p.Category)
    .AsNoTracking()
    .ToListAsync();

// ✅ 复杂关联用 AsSplitQuery 避免笛卡尔积
var orders = await db.Orders
    .Include(o => o.OrderItems)
        .ThenInclude(oi => oi.Product)
    .AsSplitQuery()
    .AsNoTracking()
    .ToListAsync();
```

### 投影（Select）

```csharp
// ✅ 只查需要的列——减少网络传输和内存
var products = await db.Products
    .AsNoTracking()
    .Where(p => p.CategoryId == categoryId)
    .Select(p => new ProductDto(p.Id, p.Name, p.Price, p.Category.Name))
    .ToListAsync(ct);

// ❌ 查了整个实体，只用了 3 个字段
var allProducts = await db.Products.ToListAsync();
var dtos = allProducts.Select(p => p.ToDto()).ToList();
```

### AsNoTracking

```csharp
// ✅ 只读查询——必须 AsNoTracking，提升性能 30-50%
var products = await db.Products
    .AsNoTracking()
    .Where(p => p.IsActive)
    .ToListAsync(ct);

// ✅ 需要修改——不加 AsNoTracking
var product = await db.Products.FindAsync(id);
product.Update(name, description, price);
await db.SaveChangesAsync(ct);
```

## 分页

```csharp
// ✅ 高效分页
public async Task<PagedResult<ProductDto>> GetPagedAsync(
    int page, int pageSize, string? searchTerm, CancellationToken ct)
{
    var query = db.Products.AsNoTracking().Include(p => p.Category).AsQueryable();

    if (!string.IsNullOrWhiteSpace(searchTerm))
        query = query.Where(p => p.Name.Contains(searchTerm));

    var totalCount = await query.CountAsync(ct);
    var items = await query
        .OrderBy(p => p.Name)
        .Skip((page - 1) * pageSize)
        .Take(pageSize)
        .Select(p => new ProductDto(p.Id, p.Name, p.Description, p.Price, p.Category.Name))
        .ToListAsync(ct);

    return new PagedResult<ProductDto>(items, totalCount, page, pageSize);
}
```

## 编译查询（高频场景）

```csharp
// ✅ 编译查询——缓存查询计划，消除编译开销
private static readonly Func<AppDbContext, int, Task<Product?>> _getById =
    EF.CompileAsyncQuery((AppDbContext db, int id) =>
        db.Products
            .Include(p => p.Category)
            .FirstOrDefault(p => p.Id == id));

public async Task<Product?> GetByIdAsync(int id) =>
    await _getById(db, id);
```

## 迁移管理

```bash
# 添加迁移
dotnet ef migrations add AddProductTable --project Infrastructure --startup-project WebApi

# 应用迁移（生产环境推荐 CI/CD 中执行，而非启动时）
dotnet ef database update --project Infrastructure --startup-project WebApi
```

```csharp
// ✅ 启动时检查（仅开发环境）
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
}

// ❌ 生产环境不要在启动时迁移——可能导致停机
```

## 并发控制

```csharp
// ✅ 乐观并发：RowVersion / ConcurrencyToken
public class Product
{
    // ...
    [Timestamp]
    public byte[]? RowVersion { get; set; }
}

// Fluent API
builder.Property(p => p.RowVersion)
    .IsRowVersion();

// 处理并发冲突
try
{
    await db.SaveChangesAsync(ct);
}
catch (DbUpdateConcurrencyException ex)
{
    foreach (var entry in ex.Entries)
    {
        var databaseValues = await entry.GetDatabaseValuesAsync(ct);
        if (databaseValues is null)
            throw new NotFoundException("Product", entry.Entity);
        // 合并策略：最后写入胜出 / 提示用户 / 刷新值
        entry.OriginalValues.SetValues(databaseValues);
    }
    await db.SaveChangesAsync(ct);
}
```

## 事务

```csharp
// ✅ 显式事务——跨多个操作
using var transaction = await db.Database.BeginTransactionAsync(ct);
try
{
    await DeductInventoryAsync(order, ct);
    await CreateOrderRecordAsync(order, ct);
    await SendConfirmationEmailAsync(order, ct);
    await transaction.CommitAsync(ct);
}
catch
{
    await transaction.RollbackAsync(ct);
    throw;
}
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 忘记 AsNoTracking | 变更追踪开销大 | 只读查询必须加 |
| N+1 查询 | 循环内逐条加载 | Include / ThenInclude |
| 客户端评估 | 内存中过滤全表数据 | 确保 Where 在 DB 执行 |
| Include 过多关联 | 笛卡尔积爆炸 | AsSplitQuery |
| 启动时自动迁移 | 生产环境可能停机 | CI/CD 管道执行迁移 |
| 直接暴露 Entity | 泄露内部状态 | DTO 隔离 |
