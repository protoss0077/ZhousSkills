# 安全编码指南

> 安全不是事后补丁，是设计阶段就必须考虑的约束。本文覆盖 C# / .NET 项目最常见的安全风险与防御措施。

---

## 1. 输入验证

### 原则
- **不信任任何外部输入**：HTTP 参数、请求体、Header、Cookie、配置文件、环境变量、数据库读取值
- **验证在入口处完成**：Controller / Middleware / Validator，业务层假设输入已合法
- **白名单优于黑名单**：定义"允许的"比"禁止的"更安全

### 实践
```csharp
// ✅ FluentValidation（推荐）
public class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    public CreateUserRequestValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required")
            .EmailAddress().WithMessage("Invalid email format")
            .MaximumLength(256);
        
        RuleFor(x => x.Age)
            .InclusiveBetween(0, 150);
        
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(100)
            .Matches(@"^[\p{L}\s\-']+$").WithMessage("Name contains invalid characters");
    }
}

// ✅ ASP.NET Core 自动验证（配合 [ApiController]）
[HttpPost("users")]
public async Task<ActionResult<UserDto>> Create(
    [FromBody] CreateUserRequest request, // 自动触发 FluentValidation
    CancellationToken ct)
{
    if (!ModelState.IsValid) return BadRequest(ModelState);
    // ...
}
```

```csharp
// ❌ 不验证直接拼 SQL
var sql = $"SELECT * FROM Users WHERE Name = '{request.Name}'"; // SQL 注入！

// ❌ 只在前端验证（可绕过）
// 后端必须独立验证
```

---

## 2. 注入防护

### SQL 注入
```csharp
// ✅ 参数化查询（Dapper）
var users = await connection.QueryAsync<User>(
    "SELECT * FROM Users WHERE Name = @Name AND Age > @MinAge",
    new { Name = name, MinAge = 18 });

// ✅ EF Core（自动参数化）
var users = await _context.Users
    .Where(u => u.Name == name && u.Age > 18)
    .ToListAsync(ct);

// ❌ 字符串拼接
var sql = "SELECT * FROM Users WHERE Name = '" + name + "'"; // 永远不要这样做
```

### XSS（跨站脚本）
```csharp
// ✅ Razor 默认 HTML 编码（自动防护）
<p>@Model.UserInput</p> @* 自动编码 < > & " '*@

// ✅ 需要输出 HTML 时，用白名单净化
@Html.Raw(Sanitizer.Sanitize(Model.HtmlContent))

// ❌ 直接输出未编码的用户输入
@Html.Raw(Model.UserInput) // XSS 风险！
```

### 命令注入
```csharp
// ❌ 拼接用户输入到命令行
Process.Start("cmd", $"/c ping {userInput}"); // 命令注入！

// ✅ 避免调用系统命令；如必须，严格验证输入
if (!Regex.IsMatch(userInput, @"^[\d.]+$"))
    throw new ArgumentException("Invalid input");
```

---

## 3. 认证与密码

### 密码存储
```csharp
// ✅ BCrypt（推荐，可调成本因子）
string hash = BCrypt.Net.BCrypt.HashPassword(password, workFactor: 12);
bool valid = BCrypt.Net.BCrypt.Verify(password, hash);

// ✅ Argon2（最安全，内存硬）
var argon2 = new Argon2id(password.getBytes());
var hash = argon2.GetHash();

// ❌ MD5 / SHA1 / SHA256（太快，可暴力破解）
var hash = SHA256.HashData(Encoding.UTF8.GetBytes(password)); // 不安全！
```

### 规则
- 密码哈希算法：BCrypt / Argon2 / scrypt（专用密码哈希）
- **永远不要** 自己设计加密方案
- **永远不要** 在日志/异常/响应中暴露密码

### JWT / Token
```csharp
// ✅ 配置 JWT 验证
services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = "myapp",
            ValidateAudience = true,
            ValidAudience = "myapp-client",
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1), // 减小时钟偏差
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(key)
        };
    });
```

---

## 4. 密钥与敏感配置

### 存储位置
```csharp
// ❌ 硬编码
var apiKey = "sk-1234567890abcdef"; // 提交到 Git 就泄漏了
var connStr = "Server=prod;Database=main;User=sa;Password=P@ssw0rd";

// ✅ 开发环境：User Secrets
// dotnet user-secrets set "ConnectionStrings:Default" "Server=..."
var connStr = _config.GetConnectionString("Default");

// ✅ 生产环境：环境变量 / Azure Key Vault / AWS Secrets Manager
// appsettings.Production.json
{
  "KeyVault": {
    "VaultUri": "https://myvault.vault.azure.net/"
  }
}

// ✅ 读取配置
var apiKey = _config["ApiSettings:Key"]; // 从环境变量或 Key Vault 读取
```

### 规则
- **密钥、密码、连接字符串禁止硬编码**
- **禁止提交到源码仓库**（.gitignore 中排除 `.env`、`appsettings.*.json` 中的敏感字段）
- 开发环境用 User Secrets 或 `.env` 文件
- 生产环境用 Key Vault / 环境变量
- 配置文件中的敏感值用 `[Redacted]` 显示

---

## 5. 日志安全

```csharp
// ❌ 日志输出敏感信息
_logger.LogInformation("User login: {Username}, Password: {Password}", username, password);
_logger.LogDebug("Connection string: {ConnStr}", connStr);
_logger.LogError(ex, "Failed to process token: {Token}", jwt);

// ✅ 只记录必要信息，脱敏处理
_logger.LogInformation("User login: {Username}", username);
_logger.LogError(ex, "Failed to process request for user {UserId}", userId);

// ✅ 自定义脱敏
public static class LogSanitizer
{
    public static string MaskEmail(string email) =>
        Regex.Replace(email, @"(?<=.{2}).(?=[^@]*@)", "*");
    // "alice@test.com" → "al***@test.com"
}
```

---

## 6. 序列化安全

```csharp
// ❌ System.Runtime.Serialization.Formatters.Binary（不安全，可 RCE）
var formatter = new BinaryFormatter();
var obj = formatter.Deserialize(stream); // 反序列化漏洞！

// ❌ Newtonsoft.Json TypeNameHandling.All（可 RCE）
var settings = new JsonSerializerSettings 
{ 
    TypeNameHandling = TypeNameHandling.All // 攻击者可注入任意类型
};

// ✅ System.Text.Json（默认安全，不解析类型）
var obj = JsonSerializer.Deserialize<MyDto>(json);

// ✅ Newtonsoft.Json（如需多态，用自定义 converter，不用 TypeNameHandling）
```

### 规则
- **禁止 BinaryFormatter**（.NET 5+ 已标记为不安全）
- **禁止 TypeNameHandling.All / Auto**
- JSON 反序列化限制最大深度和大小（防 DoS）

---

## 7. HTTPS 与传输安全

```csharp
// ✅ 强制 HTTPS
app.UseHttpsRedirection();
app.UseHsts();

// ✅ HttpClient 验证证书（生产环境不要用绕过）
var handler = new HttpClientHandler
{
    ServerCertificateCustomValidationCallback = 
        HttpClientHandler.DangerousAcceptAnyServerCertificateValidator // ❌ 仅开发环境
};

// ✅ 正确的做法：使用系统信任的证书
var client = new HttpClient(); // 默认验证证书
```

---

## 8. 安全检查清单

| 检查项 | 要求 |
|--------|------|
| 输入验证 | 所有外部输入在入口处验证 |
| SQL 注入 | 参数化查询 / ORM |
| XSS | Razor 默认编码，不滥用 Html.Raw |
| 密码存储 | BCrypt / Argon2，禁止 MD5/SHA |
| 密钥管理 | 不硬编码，用 Key Vault / 环境变量 |
| 日志脱敏 | 不记录密码、Token、连接字符串 |
| 序列化 | 不用 BinaryFormatter，不用 TypeNameHandling.All |
| HTTPS | 生产环境强制 HTTPS + HSTS |
| CORS | 不使用 `AllowAnyOrigin` + `AllowAnyMethod`（生产环境） |
| 依赖扫描 | 定期 `dotnet list package --vulnerable` |
