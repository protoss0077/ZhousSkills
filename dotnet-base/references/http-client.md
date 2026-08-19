# HTTP Client — HTTP 客户端规范

> `new HttpClient()` 是 .NET 最经典的坑——端口耗尽（socket exhaustion）会让整个服务瘫痪。用 `IHttpClientFactory`，或者等着线上爆炸。

## 为什么禁止 `new HttpClient()`

```csharp
// ❌ 致命错误：每次 new HttpClient() 创建新的 Socket
using var client = new HttpClient();
await client.GetAsync("https://api.example.com/data");

// 问题：
// 1. Socket 不会立即释放，大量请求导致端口耗尽
// 2. DNS 变更无法感知（Socket 被复用但 DNS 已过期）
// 3. 无法统一管理超时、重试、熔断
```

## IHttpClientFactory 使用

```csharp
// ✅ 注册命名客户端
builder.Services.AddHttpClient("PaymentApi", client =>
{
    client.BaseAddress = new Uri(builder.Configuration["PaymentApi:BaseUrl"]!);
    client.Timeout = TimeSpan.FromSeconds(30);
    client.DefaultRequestHeaders.Add("Accept", "application/json");
});

// 消费
public class PaymentService
{
    private readonly HttpClient _httpClient;

    public PaymentService(IHttpClientFactory httpClientFactory)
    {
        _httpClient = httpClientFactory.CreateClient("PaymentApi");
    }

    public async Task<PaymentResult> ChargeAsync(ChargeRequest request, CancellationToken ct)
    {
        var response = await _httpClient.PostAsJsonAsync("/charges", request, ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<PaymentResult>(ct) ?? throw new InvalidOperationException();
    }
}
```

## 类型化客户端（推荐）

```csharp
// ✅ 类型化客户端——强类型、可测试、自动管理生命周期
public class GitHubClient
{
    private readonly HttpClient _httpClient;
    private readonly ILogger<GitHubClient> _logger;

    public GitHubClient(HttpClient httpClient, ILogger<GitHubClient> logger)
    {
        _httpClient = httpClient;
        _httpClient.BaseAddress = new Uri("https://api.github.com");
        _httpClient.DefaultRequestHeaders.Add("User-Agent", "MyApp/1.0");
        _logger = logger;
    }

    public async Task<Repository?> GetRepositoryAsync(string owner, string repo, CancellationToken ct)
    {
        _logger.LogInformation("Fetching repo {Owner}/{Repo}", owner, repo);
        var response = await _httpClient.GetAsync($"/repos/{owner}/{repo}", ct);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<Repository>(ct);
    }
}

// 注册
builder.Services.AddHttpClient<GitHubClient>();

// 消费（自动注入）
public class RepoService(GitHubClient githubClient)
{
    public Task<Repository?> GetAsync(string owner, string repo, CancellationToken ct) =>
        githubClient.GetRepositoryAsync(owner, repo, ct);
}
```

## Polly 弹性策略

```csharp
// ✅ 重试 + 熔断 + 超时——组合使用
builder.Services.AddHttpClient<PaymentClient>()
    // 超时
    .AddPolicyHandler(Policy.TimeoutAsync<HttpResponseMessage>(TimeSpan.FromSeconds(10)))
    // 重试：指数退避，最多 3 次
    .AddPolicyHandler(
        HttpPolicyExtensions
            .HandleTransientHttpError() // 5xx, 408, 异常
            .Or<TimeoutRejectedException>()
            .WaitAndRetryAsync(
                retryCount: 3,
                sleepDurationProvider: attempt => TimeSpan.FromSeconds(Math.Pow(2, attempt)),
                onRetry: (outcome, delay, attempt, _) =>
                {
                    Log.Warning("Retry {Attempt} after {Delay}s due to {StatusCode}",
                        attempt, delay.TotalSeconds, outcome.Result?.StatusCode);
                }))
    // 熔断：连续 5 次失败，断开 30 秒
    .AddPolicyHandler(
        HttpPolicyExtensions
            .HandleTransientHttpError()
            .CircuitBreakerAsync(
                handledEventsAllowedBeforeBreaking: 5,
                durationOfBreak: TimeSpan.FromSeconds(30),
                onBreak: (outcome, delay) =>
                    Log.Warning("Circuit broken for {Delay}s due to {StatusCode}",
                        delay.TotalSeconds, outcome.Result?.StatusCode),
                onReset: () => Log.Information("Circuit reset"),
                onHalfOpen: () => Log.Information("Circuit half-open, testing")));
```

## 降级策略

```csharp
// ✅ 熔断触发时的降级响应
var fallbackPolicy = Policy<HttpResponseMessage>
    .Handle<BrokenCircuitException>()
    .Or<TimeoutRejectedException>()
    .FallbackAsync(
        fallbackAction: (_, _) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)
            {
                Content = new StringContent("{\"error\":\"service temporarily unavailable\"}")
            }),
        onFallbackAsync: (_, _) =>
        {
            Log.Warning("Using fallback response for downstream call");
            return Task.CompletedTask;
        });

builder.Services.AddHttpClient<PaymentClient>()
    .AddPolicyHandler(fallbackPolicy)
    .AddPolicyHandler(retryPolicy);
```

## 请求/响应处理

```csharp
// ✅ 统一添加认证头
builder.Services.AddHttpClient<PaymentClient>()
    .AddHttpMessageHandler(() => new AuthDelegatingHandler());

public class AuthDelegatingHandler : DelegatingHandler
{
    private readonly ITokenProvider _tokenProvider;
    public AuthDelegatingHandler(ITokenProvider tokenProvider) => _tokenProvider = tokenProvider;

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var token = await _tokenProvider.GetTokenAsync(cancellationToken);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await base.SendAsync(request, cancellationToken);
    }
}

// ✅ 请求日志拦截器
public class LoggingDelegatingHandler(ILogger<LoggingDelegatingHandler> logger) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        logger.LogInformation("HTTP {Method} {Uri}", request.Method, request.RequestUri);
        var sw = Stopwatch.StartNew();
        var response = await base.SendAsync(request, cancellationToken);
        logger.LogInformation("HTTP {StatusCode} in {Elapsed}ms",
            (int)response.StatusCode, sw.ElapsedMilliseconds);
        return response;
    }
}
```

## CancellationToken 传递

```csharp
// ✅ 所有异步 HTTP 调用必须传递 CancellationToken
public async Task<string> GetDataAsync(CancellationToken ct)
{
    var response = await _httpClient.GetAsync("/api/data", ct); // ✅
    response.EnsureSuccessStatusCode();
    return await response.Content.ReadAsStringAsync(ct); // ✅
}

// ❌ 省略 CancellationToken——无法响应停机请求
public async Task<string> GetDataAsync()
{
    var response = await _httpClient.GetAsync("/api/data"); // ❌
    return await response.Content.ReadAsStringAsync(); // ❌
}
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| `new HttpClient()` | Socket 耗尽、DNS 过期 | `IHttpClientFactory` / 类型化客户端 |
| 省略 CancellationToken | 无法优雅停机 | 所有 async 方法传 ct |
| 不配置超时 | 请求无限挂起 | `.AddPolicyHandler(Policy.TimeoutAsync)` |
| 无重试策略 | 瞬态故障导致级联失败 | Polly `WaitAndRetryAsync` |
| 无熔断 | 下游崩溃拖垮上游 | Polly `CircuitBreakerAsync` |
| 响应不检查状态码 | 吞掉错误 | `EnsureSuccessStatusCode()` 或手动检查 |
