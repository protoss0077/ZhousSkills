# Minimal APIs — 端点路由规范

> Minimal APIs 是 ASP.NET Core 的轻量级入口。轻不等于随意——端点组织、过滤器、验证、错误处理都有章法。

## 端点组织（Route Groups）

```csharp
// ✅ 按资源分组，统一配置中间件和标签
var app = builder.Build();

var api = app.MapGroup("/api/v1")
    .WithOpenApi()
    .WithTags("v1");

var products = api.MapGroup("/products")
    .WithTags("Products");

products.MapGet("/", GetAllProducts);
products.MapGet("/{id:int}", GetProductById);
products.MapPost("/", CreateProduct).RequireAuthorization("AdminOnly");
products.MapPut("/{id:int}", UpdateProduct).RequireAuthorization("AdminOnly");
products.MapDelete("/{id:int}", DeleteProduct).RequireAuthorization("AdminOnly");

// ✅ 按文件拆分端点
// Endpoints/ProductEndpoints.cs
public static class ProductEndpoints
{
    public static IEndpointRouteBuilder MapProductEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/products")
            .WithTags("Products")
            .WithOpenApi();

        group.MapGet("/", GetAllProducts);
        group.MapGet("/{id:int}", GetProductById);
        group.MapPost("/", CreateProduct);

        return app;
    }

    private static async Task<IResult> GetAllProducts(
        [AsParameters] GetProductsQuery query,
        ISender sender,
        CancellationToken ct)
    {
        var result = await sender.Send(query, ct);
        return Results.Ok(result);
    }

    private static async Task<IResult> GetProductById(
        int id, ISender sender, CancellationToken ct)
    {
        var result = await sender.Send(new GetProductQuery(id), ct);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }
}

// Program.cs
app.MapProductEndpoints();
app.MapOrderEndpoints();
app.MapAuthEndpoints();
```

## 参数绑定

```csharp
// ✅ [AsParameters] 聚合绑定——多参数简化
public record PaginationParams(
    [property: FromQuery(Name = "page")] int Page = 1,
    [property: FromQuery(Name = "pageSize")] int PageSize = 20
);

public record FilterParams(
    [property: FromQuery] string? SearchTerm = null,
    [property: FromQuery] int? CategoryId = null,
    [property: FromQuery] decimal? MinPrice = null,
    [property: FromQuery] decimal? MaxPrice = null
);

app.MapGet("/api/products", async (
    [AsParameters] PaginationParams pagination,
    [AsParameters] FilterParams filter,
    IProductService service,
    CancellationToken ct) =>
{
    var result = await service.QueryAsync(pagination, filter, ct);
    return Results.Ok(result);
});

// ✅ 路径参数类型约束
app.MapGet("/api/orders/{id:guid}", GetOrderById); // GUID
app.MapGet("/api/users/{id:int:min(1)}", GetUserById); // int >= 1
app.MapGet("/api/files/{**path}", GetFile); // catch-all
```

## Endpoint Filters

```csharp
// ✅ 验证过滤器
public class ValidationFilter<T> : IEndpointFilter where T : class
{
    private readonly IValidator<T> _validator;
    public ValidationFilter(IValidator<T> validator) => _validator = validator;

    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context,
        EndpointFilterDelegate next)
    {
        var request = context.Arguments.OfType<T>().FirstOrDefault();
        if (request is null)
            return Results.BadRequest("Invalid request body");

        var result = await _validator.ValidateAsync(request);
        if (!result.IsValid)
            return Results.ValidationProblem(result.ToDictionary());

        return await next(context);
    }
}

// ✅ 日志/计时过滤器
public class TimingFilter : IEndpointFilter
{
    private readonly ILogger<TimingFilter> _logger;
    public TimingFilter(ILogger<TimingFilter> logger) => _logger = logger;

    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context,
        EndpointFilterDelegate next)
    {
        var sw = Stopwatch.StartNew();
        var result = await next(context);
        _logger.LogInformation("{Method} {Path} responded {StatusCode} in {Elapsed}ms",
            context.HttpContext.Request.Method,
            context.HttpContext.Request.Path,
            context.HttpContext.Response.StatusCode,
            sw.ElapsedMilliseconds);
        return result;
    }
}

// 注册
builder.Services.AddValidatorsFromAssemblyContaining<Program>();

app.MapPost("/api/products", CreateProduct)
    .AddEndpointFilter<ValidationFilter<CreateProductRequest>>()
    .AddEndpointFilter<TimingFilter>();
```

## 错误处理

```csharp
// ✅ 全局异常处理
app.UseExceptionHandler(exceptionHandlerApp =>
{
    exceptionHandlerApp.Run(async context =>
    {
        var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        var problemDetails = exception switch
        {
            ValidationException ve => TypedResults.ValidationProblem(
                ve.Errors.ToDictionary(e => e.PropertyName, e => new[] { e.ErrorMessage })),
            NotFoundException nfe => TypedResults.NotFound(new { nfe.Message }),
            UnauthorizedException => TypedResults.Unauthorized(),
            _ => TypedResults.Problem(
                statusCode: StatusCodes.Status500InternalServerError,
                detail: context.RequestServices.GetRequiredService<IHostEnvironment>()
                    .IsDevelopment() ? exception?.Message : "An unexpected error occurred")
        };
        await problemDetails.ExecuteAsync(context);
    });
});

// ✅ 端点级异常过滤器
public class ExceptionFilter : IEndpointFilter
{
    private readonly ILogger<ExceptionFilter> _logger;
    public ExceptionFilter(ILogger<ExceptionFilter> logger) => _logger = logger;

    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        try { return await next(context); }
        catch (ValidationException ex)
        {
            _logger.LogWarning(ex, "Validation failed for {Endpoint}", context.HttpContext.Request.Path);
            return Results.ValidationProblem(ex.Errors.ToDictionary(
                e => e.PropertyName, e => new[] { e.ErrorMessage }));
        }
        catch (NotFoundException ex)
        {
            return Results.NotFound(new { ex.Message });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled error at {Path}", context.HttpContext.Request.Path);
            return Results.Problem("An unexpected error occurred");
        }
    }
}
```

## 响应声明（Produces）

```csharp
// ✅ 声明所有可能的响应——Swagger 文档自动生成
app.MapGet("/api/products/{id:int}", GetProductById)
    .Produces<ProductDto>(StatusCodes.Status200OK)
    .Produces(StatusCodes.Status404NotFound)
    .ProducesValidationProblem();

app.MapPost("/api/products", CreateProduct)
    .Produces<ProductDto>(StatusCodes.Status201Created)
    .ProducesValidationProblem()
    .ProducesProblem(StatusCodes.Status409Conflict);

// ✅ 统一 ProblemDetails 响应格式
// .NET 8 默认使用 RFC 7807 ProblemDetails
app.MapPost("/api/orders", CreateOrder)
    .Produces<OrderDto>(StatusCodes.Status201Created)
    .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest);
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 所有端点堆在 Program.cs | 文件臃肿，无法维护 | 按资源拆分 + 扩展方法 |
| 不声明 Produces | Swagger 文档缺失 | 每个端点声明响应类型 |
| 手动 try/catch 每个端点 | 重复代码 | 全局 ExceptionHandler + Endpoint Filter |
| 不用 Endpoint Filter | 验证/日志逻辑散落 | `IEndpointFilter` 统一处理 |
| 不传 CancellationToken | 无法响应停机 | 所有 async 参数传 ct |
