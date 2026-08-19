# Configuration — 配置系统规范

> .NET 配置系统是分层管道：appsettings → 环境变量 → User Secrets → Key Vault。配置错了，应用跑着跑着就歪了。

## 配置源优先级

配置按顺序加载，**后加载的覆盖先加载的**：

```csharp
var builder = Host.CreateApplicationBuilder(args);

// 默认加载顺序（WebApplication 同理）：
// 1. appsettings.json
// 2. appsettings.{Environment}.json
// 3. User Secrets（仅 Development）
// 4. 环境变量
// 5. 命令行参数
```

| 配置源 | 适用环境 | 存储内容 |
|--------|---------|---------|
| `appsettings.json` | 所有 | 非敏感默认值 |
| `appsettings.Production.json` | Production | 环境差异化配置 |
| User Secrets | Development | 本地开发密钥 |
| 环境变量 | 所有（尤其容器） | 容器编排注入 |
| Azure Key Vault | Production | 密钥、证书 |

## Options Pattern（必须使用）

### IOptions<T> / IOptionsSnapshot<T> / IOptionsMonitor<T>

| 接口 | 生命周期 | 支持重新加载 | 典型场景 |
|------|---------|------------|---------|
| `IOptions<T>` | Singleton（首次读取，不更新） | ❌ | 启动时确定的不变配置 |
| `IOptionsSnapshot<T>` | Scoped（每请求重新读取） | ✅（配合 `reloadOnChange`） | Web API 每请求读取配置 |
| `IOptionsMonitor<T>` | Singleton（持续监听变化） | ✅ | 后台服务、实时配置变更 |

```csharp
// ✅ 正确：使用 IOptions<T> 绑定配置
public class EmailSettings
{
    public const string SectionName = "Email";
    public required string SmtpHost { get; init; }
    public required int SmtpPort { get; init; }
    public required string FromAddress { get; init; }
}

// 注册
builder.Services.Configure<EmailSettings>(
    builder.Configuration.GetSection(EmailSettings.SectionName));

// 消费
public class EmailService
{
    private readonly EmailSettings _settings;
    public EmailService(IOptions<EmailSettings> options) =>
        _settings = options.Value;
}

// ❌ 错误：直接注入 IConfiguration 到业务层
public class EmailService
{
    private readonly IConfiguration _config;
    public EmailService(IConfiguration config) => _config = config;
    public void Send() => _config["Email:SmtpHost"]; // 散落、无类型安全
}
```

### 配置验证

```csharp
// ✅ 使用 DataAnnotations 验证
public class DatabaseSettings
{
    public const string SectionName = "Database";

    [Required]
    [MinLength(10)]
    public required string ConnectionString { get; init; }

    [Range(1, 1000)]
    public int MaxPoolSize { get; init; } = 100;

    [Range(1, 300)]
    public int CommandTimeoutSeconds { get; init; } = 30;
}

// 注册时自动验证——启动失败比运行中失败好
builder.Services.Configure<DatabaseSettings>(
    builder.Configuration.GetSection(DatabaseSettings.SectionName))
    .ValidateDataAnnotations();

// ✅ 更灵活：IValidateOptions<T>
public class JwtSettingsValidator : IValidateOptions<JwtSettings>
{
    public ValidateOptionsResult Validate(string? name, JwtSettings options)
    {
        var failures = new List<string>();
        if (string.IsNullOrEmpty(options.Secret) || options.Secret.Length < 32)
            failures.Add("JWT Secret must be at least 32 characters");
        if (options.ExpirationMinutes <= 0)
            failures.Add("ExpirationMinutes must be positive");
        return failures.Count > 0
            ? ValidateOptionsResult.Fail(failures)
            : ValidateOptionsResult.Success;
    }
}

builder.Services.AddSingleton<IValidateOptions<JwtSettings>, JwtSettingsValidator>();
```

## 敏感配置管理

```bash
# 开发环境：User Secrets
dotnet user-secrets init
dotnet user-secrets set "Database:ConnectionString" "Server=..."
dotnet user-secrets set "Jwt:Secret" "your-32-char-secret-key-here"
```

```csharp
// Production：Azure Key Vault
builder.Configuration.AddAzureKeyVault(
    new Uri(builder.Configuration["KeyVault:Url"]!),
    new DefaultAzureCredential());

// ❌ 禁止：在 appsettings.json 中硬编码密钥
// "ConnectionStrings": { "Default": "Server=prod;Password=abc123" }
```

## 配置绑定最佳实践

```csharp
// ✅ 命名约定：SectionName 常量
public class RedisSettings
{
    public const string SectionName = "Redis";
    public required string ConnectionString { get; init; }
    public string InstanceName { get; init; } = "MyApp_";
    public TimeSpan DefaultExpiry { get; init; } = TimeSpan.FromMinutes(10);
}

// ✅ 使用 GetSection + Configure
builder.Services.Configure<RedisSettings>(
    builder.Configuration.GetSection(RedisSettings.SectionName));

// ✅ 环境变量覆盖（容器场景）
// ASPNETCORE_ENVIRONMENT=Production
// Database__ConnectionString=Server=prod-db;...
// Redis__ConnectionString=redis-cache:6379
```

## 多环境配置策略

```
appsettings.json              ← 所有环境共享的默认值
appsettings.Development.json  ← 开发环境覆盖
appsettings.Staging.json      ← 预发布环境覆盖
appsettings.Production.json   ← 生产环境覆盖（通常留空，由环境变量注入）
```

```json
// appsettings.json
{
  "Logging": {
    "LogLevel": {
      "Default": "Information",
      "Microsoft.AspNetCore": "Warning",
      "Microsoft.EntityFrameworkCore": "Warning"
    }
  },
  "Database": {
    "MaxPoolSize": 100,
    "CommandTimeoutSeconds": 30
  }
}

// appsettings.Development.json
{
  "Logging": {
    "LogLevel": {
      "Default": "Debug"
    }
  },
  "Database": {
    "ConnectionString": "Server=localhost;Database=MyApp;TrustServerCertificate=true"
  }
}
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| `IConfiguration["key"]` 散落 | 无类型安全、无验证 | `IOptions<T>` + 验证 |
| 硬编码密钥 | 泄露风险 | User Secrets / Key Vault |
| 不验证配置 | 运行时才发现缺配置 | 启动时 ValidateDataAnnotations |
| 不区分环境 | 开发配置泄漏到生产 | 环境专用 appsettings + 环境变量 |
| 配置不热更新 | 修改配置需要重启 | `IOptionsMonitor<T>` + `reloadOnChange` |
