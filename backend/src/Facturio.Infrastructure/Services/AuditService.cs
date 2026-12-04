using System.Text.Json;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;

namespace Facturio.Infrastructure.Services;

public sealed class AuditService(
    IApplicationDbContext dbContext,
    IDateTimeProvider dateTimeProvider)
    : IAuditService
{
    public async Task LogAsync(
        Guid tenantId,
        Guid? userId,
        string action,
        string entityName,
        Guid? entityId = null,
        object? details = null,
        CancellationToken cancellationToken = default)
    {
        var detailsJson = details is null ? null : JsonSerializer.Serialize(details);
        var entry = AuditLog.Create(
            tenantId,
            userId,
            action,
            entityName,
            entityId,
            detailsJson,
            dateTimeProvider.UtcNow);

        dbContext.AuditLogs.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
