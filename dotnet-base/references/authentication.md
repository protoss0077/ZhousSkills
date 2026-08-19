# Authentication — 认证授权规范

> JWT 是 .NET API 最常用的认证方案。密钥管理、Token 验证、授权策略——错一步就是安全漏洞。

## JWT 配置

```csharp
// ✅ JwtSettings 通过 Options Pattern 绑定
public class JwtSettings
{
    public const string SectionName = "JwtSettings";
    public required string Secret { get; init; }      // 至少 32 字符
    public required string Issuer { get; init; }
    public required string Audience { get; init; }
    public int ExpirationMinutes { get; init; } = 60;
}

// ✅ 注册认证服务
builder.Services.Configure<JwtSettings>(
    builder.Configuration.GetSection(JwtSettings.SectionName));

var jwtSettings = builder.Configuration
    .GetSection(JwtSettings.SectionName)
    .Get<JwtSettings>()!;

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(jwtSettings.Secret)),
        ValidateIssuer = true,
        ValidIssuer = jwtSettings.Issuer,
        ValidateAudience = true,
        ValidAudience = jwtSettings.Audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero  // ✅ 必须归零
    };
});

// 中间件顺序：先认证，后授权
app.UseAuthentication();
app.UseAuthorization();
```

## JWT Token 生成

```csharp
// ✅ JWT 服务实现
public interface IJwtService
{
    string GenerateToken(int userId, string email, IList<string> roles);
}

public class JwtService(IOptions<JwtSettings> options) : IJwtService
{
    private readonly JwtSettings _settings = options.Value;

    public string GenerateToken(int userId, string email, IList<string> roles)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(JwtRegisteredClaimNames.Email, email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_settings.ExpirationMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
```

## 密码哈希

```csharp
// ✅ 使用 PBKDF2 + 随机盐
public class PasswordHasher : IPasswordHasher
{
    private const int SaltSize = 16;
    private const int HashSize = 32;
    private const int Iterations = 210_000; // .NET 8 推荐值

    public string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        using var pbkdf2 = new Rfc2898DeriveBytes(
            password, salt, Iterations, HashAlgorithmName.SHA256);
        var hash = pbkdf2.GetBytes(HashSize);

        var result = new byte[SaltSize + HashSize];
        Buffer.BlockCopy(salt, 0, result, 0, SaltSize);
        Buffer.BlockCopy(hash, 0, result, SaltSize, HashSize);
        return Convert.ToBase64String(result);
    }

    public bool VerifyPassword(string password, string storedHash)
    {
        var hashBytes = Convert.FromBase64String(storedHash);
        var salt = hashBytes[..SaltSize];
        var storedHashValue = hashBytes[SaltSize..];

        using var pbkdf2 = new Rfc2898DeriveBytes(
            password, salt, Iterations, HashAlgorithmName.SHA256);
        var computedHash = pbkdf2.GetBytes(HashSize);

        return CryptographicOperations.FixedTimeEquals(computedHash, storedHashValue);
    }
}

// ❌ 禁止：MD5 / SHA256 直接哈希（无盐、可碰撞）
var hash = SHA256.HashData(Encoding.UTF8.GetBytes(password)); // 不安全！
```

## Authorization Policies

```csharp
// ✅ 基于策略的授权——灵活、可组合
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy =>
        policy.RequireRole("Admin"));

    options.AddPolicy("UserOrAdmin", policy =>
        policy.RequireRole("User", "Admin"));

    options.AddPolicy("RequireEmailVerified", policy =>
        policy.RequireClaim("email_verified", "true"));

    options.AddPolicy("MinimumAge21", policy =>
        policy.Requirements.Add(new MinimumAgeRequirement(21)));
});

// 自定义策略处理器
public class MinimumAgeRequirement(int age) : IAuthorizationRequirement
{
    public int Age { get; } = age;
}

public class MinimumAgeHandler(ILogger<MinimumAgeHandler> logger)
    : AuthorizationHandler<MinimumAgeRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context, MinimumAgeRequirement requirement)
    {
        var dobClaim = context.User.FindFirst("date_of_birth");
        if (dobClaim is null) return Task.CompletedTask;

        if (DateTime.TryParse(dobClaim.Value, out var dob))
        {
            var age = DateTime.UtcNow.Year - dob.Year;
            if (age >= requirement.Age)
                context.Succeed(requirement);
        }
        return Task.CompletedTask;
    }
}

builder.Services.AddSingleton<IAuthorizationHandler, MinimumAgeHandler>();

// 应用到端点
app.MapGet("/api/admin/users", GetAllUsers)
    .RequireAuthorization("AdminOnly");

app.MapGet("/api/profile", GetProfile)
    .RequireAuthorization(); // 仅要求已认证

app.MapPost("/api/products", CreateProduct)
    .RequireAuthorization("UserOrAdmin");
```

## Current User 服务

```csharp
// ✅ 抽象当前用户——业务层不直接依赖 HttpContext
public interface ICurrentUserService
{
    int? UserId { get; }
    string? Email { get; }
    bool IsAuthenticated { get; }
    bool IsInRole(string role);
}

public class CurrentUserService(IHttpContextAccessor httpContextAccessor) : ICurrentUserService
{
    public int? UserId
    {
        get
        {
            var claim = httpContextAccessor.HttpContext?.User?
                .FindFirstValue(ClaimTypes.NameIdentifier);
            return int.TryParse(claim, out var id) ? id : null;
        }
    }

    public string? Email =>
        httpContextAccessor.HttpContext?.User?.FindFirstValue(ClaimTypes.Email);

    public bool IsAuthenticated =>
        httpContextAccessor.HttpContext?.User?.Identity?.IsAuthenticated ?? false;

    public bool IsInRole(string role) =>
        httpContextAccessor.HttpContext?.User?.IsInRole(role) ?? false;
}

// 注册
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
```

## 敏感配置安全

```json
// ❌ 禁止：appsettings.json 中硬编码
{
  "JwtSettings": {
    "Secret": "my-super-secret-key-12345678"
  }
}

// ✅ 开发环境：User Secrets
// dotnet user-secrets set "JwtSettings:Secret" "actual-secret-at-least-32-chars"

// ✅ 生产环境：Azure Key Vault / AWS Secrets Manager / 环境变量
// ConnectionStrings__Default=...
// JwtSettings__Secret=...
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 硬编码 JWT 密钥 | 代码泄露 = 全部 Token 泄露 | User Secrets / Key Vault |
| ClockSkew 保留默认 | 5 分钟窗口期可重放 | `ClockSkew = TimeSpan.Zero` |
| 弱密钥（< 32 字符） | 暴力破解 | 至少 256-bit (32 bytes) |
| MD5/SHA256 无盐哈希 | 彩虹表攻击 | PBKDF2 + 随机盐 |
| 业务层直接读 HttpContext | 无法测试，耦合 | `ICurrentUserService` 抽象 |
| 不验证 Issuer/Audience | Token 可被跨服务重用 | `ValidateIssuer + ValidateAudience` |
| 忘记 `UseAuthentication` | 所有端点无认证 | 中间件顺序：Auth → Authz |
