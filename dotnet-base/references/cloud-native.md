# Cloud-Native — 容器化与可观测性规范

> 容器化和可观测性不是锦上添花——它们是生产环境的基本门槛。没有健康检查，K8s 不知道你的服务是否活着；没有分布式追踪，出了问题你只能猜。

## Docker 多阶段构建

```dockerfile
# ✅ 优化：最小镜像、非 root 用户、依赖缓存层
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# 先复制 csproj，利用 Docker 缓存层
COPY ["WebApi/WebApi.csproj", "WebApi/"]
COPY ["Application/Application.csproj", "Application/"]
COPY ["Infrastructure/Infrastructure.csproj", "Infrastructure/"]
COPY ["Domain/Domain.csproj", "Domain/"]
RUN dotnet restore "WebApi/WebApi.csproj"

# 复制源码并构建
COPY . .
WORKDIR "/src/WebApi"
RUN dotnet build -c Release -o /app/build

# 发布
FROM build AS publish
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false

# 运行时镜像
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
EXPOSE 8080

# 非 root 用户
RUN adduser --disabled-password --gecos '' appuser && chown -R appuser /app
USER appuser

COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "WebApi.dll"]
```

```yaml
# docker-compose.yml（开发环境）
version: '3.8'
services:
  api:
    build: .
    ports: ["8080:8080"]
    environment:
      - ASPNETCORE_ENVIRONMENT=Development
      - ConnectionStrings__DefaultConnection=Server=db;Database=MyApp;TrustServerCertificate=true
    depends_on: [db, redis]

  db:
    image: mcr.microsoft.com/mssql/server:2022-latest
    environment:
      - ACCEPT_EULA=Y
      - SA_PASSWORD=YourStrong@Passw0rd
    volumes: [sqldata:/var/opt/mssql]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

volumes:
  sqldata:
```

## 健康检查

```csharp
// ✅ 分层健康检查：存活（liveness）、就绪（readiness）、启动（startup）
builder.Services.AddHealthChecks()
    .AddDbContextCheck<AppDbContext>("database", tags: ["ready"])
    .AddRedis(builder.Configuration.GetConnectionString("Redis")!, "redis", tags: ["ready"])
    .AddCheck<CustomHealthCheck>("custom", tags: ["ready"])
    .AddCheck<StartupCheck>("startup", tags: ["startup"]);

// 存活探针：快速响应，不检查依赖
app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false // 不执行任何检查，只要进程在就行
});

// 就绪探针：检查所有依赖
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = WriteHealthCheckResponse
});

// 自定义响应格式
async Task WriteHealthCheckResponse(HttpContext context, HealthReport report)
{
    context.Response.ContentType = "application/json";
    var result = new
    {
        status = report.Status.ToString(),
        totalDuration = report.TotalDuration,
        checks = report.Entries.Select(e => new
        {
            name = e.Key,
            status = e.Value.Status.ToString(),
            description = e.Value.Description,
            duration = e.Value.Duration,
            error = e.Value.Exception?.Message
        })
    };
    await context.Response.WriteAsJsonAsync(result);
}

// 自定义健康检查实现
public class CustomHealthCheck(ILogger<CustomHealthCheck> logger) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context, CancellationToken ct)
    {
        try
        {
            var isHealthy = await PerformCheckAsync(ct);
            return isHealthy
                ? HealthCheckResult.Healthy("All systems operational")
                : HealthCheckResult.Degraded("Performance degraded");
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Health check failed");
            return HealthCheckResult.Unhealthy("Check failed", ex);
        }
    }
}
```

## K8s 部署

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: myapp-api
spec:
  replicas: 3
  selector:
    matchLabels: { app: myapp-api }
  template:
    metadata:
      labels: { app: myapp-api }
    spec:
      containers:
      - name: api
        image: myapp/api:latest
        ports: [{ containerPort: 8080 }]
        env:
        - { name: ASPNETCORE_ENVIRONMENT, value: "Production" }
        - name: ConnectionStrings__DefaultConnection
          valueFrom: { secretKeyRef: { name: myapp-secrets, key: db-connection } }
        resources:
          requests: { memory: "256Mi", cpu: "250m" }
          limits: { memory: "512Mi", cpu: "500m" }
        livenessProbe:
          httpGet: { path: /health/live, port: 8080 }
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet: { path: /health/ready, port: 8080 }
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: myapp-api-hpa
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: myapp-api }
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource: { name: cpu, target: { type: Utilization, averageUtilization: 70 } }
  - type: Resource
    resource: { name: memory, target: { type: Utilization, averageUtilization: 80 } }
```

## OpenTelemetry 可观测性

```csharp
// ✅ 三支柱：Traces + Metrics + Logs
builder.Services.AddOpenTelemetry()
    .ConfigureResource(r => r.AddService(
        serviceName: "MyApp",
        serviceVersion: "1.0.0",
        serviceInstanceId: Environment.MachineName))
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddEntityFrameworkCoreInstrumentation()
        .AddRedisInstrumentation()
        .AddOtlpExporter(opt =>
            opt.Endpoint = new Uri(builder.Configuration["Otlp:Endpoint"]!)))
    .WithMetrics(metrics => metrics
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddRuntimeInstrumentation()
        .AddProcessInstrumentation()
        .AddPrometheusExporter());

// Prometheus 端点
app.MapPrometheusScrapingEndpoint("/metrics");
```

### 自定义 Metrics

```csharp
// ✅ 使用 Meter 注册业务指标
public static class AppMetrics
{
    public static readonly Meter Meter = new("MyApp", "1.0.0");
    public static readonly Counter<long> OrdersCreated =
        Meter.CreateCounter<long>("orders.created", description: "Total orders created");
    public static readonly Histogram<double> OrderProcessingDuration =
        Meter.CreateHistogram<double>("orders.processing.duration", "ms",
            "Order processing duration");
}

// 使用
AppMetrics.OrdersCreated.Add(1, new KeyValuePair<string, object?>("customerId", order.CustomerId));

var sw = Stopwatch.StartNew();
await ProcessOrderAsync(order, ct);
AppMetrics.OrderProcessingDuration.Record(sw.Elapsed.TotalMilliseconds);
```

## 优雅停机（K8s 配合）

```csharp
// ✅ 配置足够长的停机超时
builder.Services.Configure<HostOptions>(opt =>
    opt.ShutdownTimeout = TimeSpan.FromSeconds(30));

// ✅ K8s preStop hook 给应用时间排空连接
// 在 deployment.yaml 中：
// lifecycle:
//   preStop:
//     exec:
//       command: ["/bin/sh", "-c", "sleep 10"]
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 单阶段 Dockerfile | 镜像大、泄露源码 | 多阶段构建 |
| 以 root 运行 | 安全漏洞 | 创建非 root 用户 |
| 无健康检查 | K8s 无法判断服务状态 | liveness + readiness 分离 |
| 无资源限制 | Pod 被驱逐或 OOM | requests + limits |
| 无可观测性 | 故障无法定位 | OpenTelemetry 三支柱 |
| 停机超时太短 | 请求被截断 | ShutdownTimeout ≥ 30s |
| 启动时同步迁移 | 阻塞启动、可能失败 | CI/CD 管道执行迁移 |
