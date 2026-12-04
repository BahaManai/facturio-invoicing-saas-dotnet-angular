namespace Facturio.Application.Common.Interfaces;

public interface IAuditService
{
    Task LogAsync(
        Guid tenantId,
        Guid? userId,
        string action,
        string entityName,
        Guid? entityId = null,
        object? details = null,
        CancellationToken cancellationToken = default);
}
