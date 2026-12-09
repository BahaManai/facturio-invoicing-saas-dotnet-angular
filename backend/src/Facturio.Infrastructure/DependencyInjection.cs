using Facturio.Application.Common.Interfaces;
using Facturio.Infrastructure.Persistence;
using Facturio.Infrastructure.Persistence.Interceptors;
using Facturio.Infrastructure.Security;
using Facturio.Infrastructure.Services;
using Facturio.Infrastructure.Services.Ai;
using Facturio.Infrastructure.Services.Email;
using Facturio.Infrastructure.Services.Jobs;
using Facturio.Infrastructure.Services.Pdf;
using Facturio.Infrastructure.Services.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Facturio.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddHttpContextAccessor();

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.Configure<AiOptions>(configuration.GetSection(AiOptions.SectionName));
        services.Configure<BackgroundJobsOptions>(configuration.GetSection(BackgroundJobsOptions.SectionName));
        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));

        services.AddHttpClient(HybridAiService.HttpClientName);

        services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();
        services.AddSingleton<IPasswordHasher, PasswordHasherService>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddSingleton<IPublicTokenGenerator, PublicTokenGenerator>();
        services.AddSingleton<ITenantLogoStorage, LocalTenantLogoStorage>();
        services.AddSingleton<IPdfDocumentGenerator, QuestPdfDocumentGenerator>();
        services.AddScoped<IEmailService, MailKitEmailService>();
        services.AddScoped<IAiService, HybridAiService>();
        services.AddScoped<IOverdueInvoiceScanner, OverdueInvoiceScanner>();
        services.AddHostedService<OverdueDetectionBackgroundService>();

        services.AddScoped<HttpContextCurrentUserService>();
        services.AddScoped<ICurrentUserService>(sp => sp.GetRequiredService<HttpContextCurrentUserService>());
        services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<HttpContextCurrentUserService>());

        services.AddScoped<AuditableAndTenantSaveChangesInterceptor>();

        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("La chaîne de connexion 'DefaultConnection' est manquante.");

        services.AddDbContext<FacturioDbContext>((sp, options) =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsAssembly(typeof(FacturioDbContext).Assembly.FullName);
            });
            options.AddInterceptors(sp.GetRequiredService<AuditableAndTenantSaveChangesInterceptor>());
        });

        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<FacturioDbContext>());
        services.AddScoped<IAuditService, AuditService>();
        services.AddScoped<IDocumentNumberGenerator, DocumentNumberGenerator>();

        return services;
    }
}
