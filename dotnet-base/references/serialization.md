# Serialization — 序列化规范

> 序列化是 API 的边界。配置错了，前端拿到 snake_case，移动端解析崩溃，AOT 编译直接报错。

## System.Text.Json 核心配置

```csharp
// ✅ 全局复用 Options——静态或 DI 注册
public static class JsonDefaults
{
    public static readonly JsonSerializerOptions Default = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = false,
        NumberHandling = JsonNumberHandling.AllowReadingFromString,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) }
    };
}

// ✅ Web API 全局配置
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// ❌ 错误：每次请求新建 Options——性能灾难
public async Task<IResult> GetProduct(int id, IProductService svc)
{
    var product = await svc.GetByIdAsync(id);
    var json = JsonSerializer.Serialize(product, new JsonSerializerOptions { ... }); // 每次分配！
    return Results.Content(json, "application/json");
}
```

## AOT 源生成器

```csharp
// ✅ Native AOT 必须使用 JsonSerializerContext
[JsonSerializable(typeof(ProductDto))]
[JsonSerializable(typeof(List<ProductDto>))]
[JsonSerializable(typeof(CreateProductRequest))]
[JsonSerializable(typeof(PagedResult<ProductDto>))]
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
public partial class AppJsonContext : JsonSerializerContext
{
}

// 使用
var json = JsonSerializer.Serialize(product, AppJsonContext.Default.ProductDto);
var product = JsonSerializer.Deserialize<ProductDto>(bytes, AppJsonContext.Default.ProductDto);

// ✅ Minimal API + AOT
app.MapGet("/api/products/{id}", async (int id, IProductService svc) =>
{
    var product = await svc.GetByIdAsync(id);
    return product is null ? Results.NotFound() : Results.Ok(product);
}).Produces<ProductDto>();
```

## 自定义转换器

```csharp
// ✅ 日期格式化：UTC ISO 8601
public class UtcDateTimeConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options) =>
        DateTime.Parse(reader.GetString()!, CultureInfo.InvariantCulture).ToUniversalTime();

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.ToString("O")); // ISO 8601
}

// ✅ decimal 精度
public class DecimalConverter : JsonConverter<decimal>
{
    public override decimal Read(ref Utf8JsonReader reader, Type type, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String)
            return decimal.Parse(reader.GetString()!, CultureInfo.InvariantCulture);
        return reader.GetDecimal();
    }

    public override void Write(Utf8JsonWriter writer, decimal value, JsonSerializerOptions options) =>
        writer.WriteNumberValue(value);
}

// 注册
options.Converters.Add(new UtcDateTimeConverter());
options.Converters.Add(new DecimalConverter());
```

## record 类型序列化

```csharp
// ✅ record 自动支持值相等 + 不可变 + 序列化
public record ProductDto(
    int Id,
    string Name,
    decimal Price,
    string? Description = null
);

// ✅ 嵌套 record
public record PagedResult<T>(
    List<T> Items,
    int TotalCount,
    int Page,
    int PageSize
);

// ✅ 多态序列化——使用 [JsonDerivedType]
[JsonDerivedType(typeof(Dog), "dog")]
[JsonDerivedType(typeof(Cat), "cat")]
public record Animal(string Name, string Type);

public record Dog(string Name, string Breed) : Animal(Name, "dog");
public record Cat(string Name, bool IsIndoor) : Animal(Name, "cat");
```

## 二进制序列化警告

```csharp
// ❌ BinaryFormatter 已废弃——远程代码执行漏洞（CVE）
// .NET 5+ 已完全移除 BinaryFormatter
var bf = new BinaryFormatter(); // SYSLIB0011 编译警告
bf.Serialize(stream, obj);

// ✅ 替代方案：
// 1. System.Text.Json（跨平台，推荐）
// 2. MessagePack（高性能二进制）
// 3. protobuf-net（gRPC 场景）
```

## XML 序列化注意事项

```csharp
// ⚠️ XmlSerializer 存在 XXE 攻击风险
// ✅ 禁用外部实体解析
var settings = new XmlReaderSettings
{
    DtdProcessing = DtdProcessing.Prohibit,
    XmlResolver = null
};

using var reader = XmlReader.Create(inputStream, settings);
var serializer = new XmlSerializer(typeof(MyType));
var result = serializer.Deserialize(reader);

// ✅ 优先使用 DataContractSerializer（更安全）
var dcs = new DataContractSerializer(typeof(MyType));
var obj = dcs.ReadObject(stream);
```

## 性能优化

```csharp
// ✅ 使用 Utf8JsonReader/Writer 处理大量数据
public static byte[] SerializeMany<T>(IEnumerable<T> items, JsonSerializerOptions options)
{
    var buffer = new ArrayBufferWriter<byte>();
    using var writer = new Utf8JsonWriter(buffer);
    writer.WriteStartArray();
    foreach (var item in items)
        JsonSerializer.Serialize(writer, item, options);
    writer.WriteEndArray();
    writer.Flush();
    return buffer.WrittenSpan.ToArray();
}

// ✅ Utf8JsonReader 零分配读取
public static T? Deserialize<T>(ReadOnlySpan<byte> utf8Json, JsonSerializerOptions options)
{
    var reader = new Utf8JsonReader(utf8Json);
    return JsonSerializer.Deserialize<T>(ref reader, options);
}
```

## 反模式清单

| 反模式 | 问题 | 正确做法 |
|--------|------|---------|
| 每次 new JsonSerializerOptions | 性能损耗（反射缓存重建） | 静态复用或 DI 注入 |
| BinaryFormatter | 已废弃，RCE 漏洞 | System.Text.Json / MessagePack |
| 不配置 NamingPolicy | 前后端命名不一致 | `JsonNamingPolicy.CamelCase` |
| AOT 不用源生成器 | 运行时反射失败 | `JsonSerializerContext` |
| 反序列化不受信任输入（XML） | XXE 攻击 | 禁用 DTD / 用 STJ |
| 在 record 上使用可变属性 | 破坏不可变性 | init-only 或 readonly |
