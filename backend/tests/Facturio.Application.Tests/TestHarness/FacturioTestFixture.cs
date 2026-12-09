using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Enums;
using Facturio.Infrastructure.Persistence;
using Facturio.Infrastructure.Persistence.Interceptors;
using Facturio.Infrastructure.Security;
using Facturio.Infrastructure.Services;
using Facturio.Infrastructure.Services.Ai;
using Facturio.Infrastructure.Services.Jobs;
using Facturio.Infrastructure.Services.Pdf;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Facturio.Application.Tests.TestHarness;

public sealed class MutableTestCurrentUserService : ICurrentUserService, ITenantContext
{
    public Guid? UserId { get; set; }
    public Guid? TenantId { get; set; }
    public UserRole? Role { get; set; }
    public bool IsAuthenticated => UserId.HasValue;

    public void SetContext(Guid? tenantId, Guid? userId = null, UserRole? role = UserRole.TenantAdmin)
    {
        TenantId = tenantId;
        UserId = userId;
        Role = role;
    }

    public void Clear()
    {
        TenantId = null;
        UserId = null;
        Role = null;
    }
}

public sealed class FakeDateTimeProvider : IDateTimeProvider
{
    public DateTimeOffset UtcNow { get; set; } = new(2026, 12, 4, 20, 0, 0, TimeSpan.Zero);
}

public sealed class FakeEmailService : IEmailService
{
    public string PublicPortalBaseUrl => "http://localhost:4200/portal";
    public List<EmailMessage> SentMessages { get; } = [];

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default)
    {
        SentMessages.Add(message);
        return Task.CompletedTask;
    }
}

public sealed class FallbackTestAiService : IAiService
{
    public Task<GeneratedReminderResult> GenerateReminderDraftAsync(
        ReminderGenerationContext context,
        CancellationToken cancellationToken = default)
        => Task.FromResult(FallbackReminderTemplateGenerator.Generate(context));

    public Task<TreasuryAnalysisResult> GenerateTreasuryAnalysisAsync(
        TreasuryAnalysisContext context,
        CancellationToken cancellationToken = default)
        => Task.FromResult(FallbackTreasuryAnalyzer.Analyze(context));
}

public sealed class FakeTenantNotificationService : ITenantNotificationService
{
    public List<(Guid TenantId, TenantNotificationEvent Event)> Notifications { get; } = [];

    public Task NotifyTenantAsync(
        Guid tenantId,
        TenantNotificationEvent notification,
        CancellationToken cancellationToken = default)
    {
        Notifications.Add((tenantId, notification));
        return Task.CompletedTask;
    }
}

public sealed class InMemoryTenantLogoStorage : ITenantLogoStorage
{
    public Dictionary<string, StoredLogoFile> Files { get; } = new(StringComparer.Ordinal);

    public Task<string> SaveAsync(
        Guid tenantId,
        byte[] content,
        string fileExtension,
        CancellationToken cancellationToken = default)
    {
        var ext = fileExtension.StartsWith('.') ? fileExtension.ToLowerInvariant() : "." + fileExtension.ToLowerInvariant();
        var key = $"{tenantId:N}_{Guid.NewGuid():N}{ext}";
        var contentType = ext switch
        {
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".webp" => "image/webp",
            _ => "application/octet-stream"
        };
        Files[key] = new StoredLogoFile(content.ToArray(), contentType);
        return Task.FromResult(key);
    }

    public Task<StoredLogoFile?> ReadAsync(string storageKey, CancellationToken cancellationToken = default) =>
        Task.FromResult(Files.TryGetValue(storageKey, out var file) ? file : null);

    public byte[]? TryReadBytes(string storageKey) =>
        Files.TryGetValue(storageKey, out var file) ? file.Content : null;

    public Task DeleteAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        Files.Remove(storageKey);
        return Task.CompletedTask;
    }
}

public sealed class FacturioTestFixture : IDisposable
{
    private readonly SqliteConnection _connection;

    public MutableTestCurrentUserService CurrentUser { get; } = new();
    public FakeDateTimeProvider Clock { get; } = new();
    public IPasswordHasher PasswordHasher { get; } = new PasswordHasherService();
    public IJwtTokenGenerator JwtTokenGenerator { get; }
    public FacturioDbContext DbContext { get; }
    public IAuditService AuditService { get; }
    public IDocumentNumberGenerator DocumentNumberGenerator { get; }
    public IPublicTokenGenerator PublicTokenGenerator { get; } = new PublicTokenGenerator();
    public InMemoryTenantLogoStorage LogoStorage { get; } = new();
    public IPdfDocumentGenerator PdfGenerator { get; }
    public FakeEmailService EmailService { get; } = new();
    public IAiService AiService { get; } = new FallbackTestAiService();
    public FakeTenantNotificationService NotificationService { get; } = new();
    public IOverdueInvoiceScanner OverdueScanner { get; }

    public FacturioTestFixture()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        JwtTokenGenerator = new JwtTokenGenerator(
            Options.Create(new JwtOptions
            {
                Issuer = "Facturio.Tests",
                Audience = "Facturio.Tests",
                SecretKey = "Unit-Test-Secret-Key-At-Least-32-Characters-Long!!",
                AccessTokenMinutes = 30,
                RefreshTokenDays = 7
            }),
            Clock);

        var interceptor = new AuditableAndTenantSaveChangesInterceptor(CurrentUser, Clock);
        var options = new DbContextOptionsBuilder<FacturioDbContext>()
            .UseSqlite(_connection)
            .AddInterceptors(interceptor)
            .Options;

        DbContext = new FacturioDbContext(options, CurrentUser);
        DbContext.Database.EnsureCreated();

        AuditService = new AuditService(DbContext, Clock);
        DocumentNumberGenerator = new DocumentNumberGenerator(DbContext);
        PdfGenerator = new QuestPdfDocumentGenerator(LogoStorage);
        OverdueScanner = new OverdueInvoiceScanner(
            DbContext, AiService, EmailService, Clock, NullLogger<OverdueInvoiceScanner>.Instance);
    }

    public void Dispose()
    {
        DbContext.Dispose();
        _connection.Dispose();
    }
}
