using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class AuditLog : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid? UserId { get; private set; }
    public string Action { get; private set; } = string.Empty;
    public string EntityName { get; private set; } = string.Empty;
    public Guid? EntityId { get; private set; }
    public string? DetailsJson { get; private set; }
    public DateTimeOffset OccurredAt { get; private set; }

    private AuditLog()
    {
    }

    public static AuditLog Create(
        Guid tenantId,
        Guid? userId,
        string action,
        string entityName,
        Guid? entityId,
        string? detailsJson,
        DateTimeOffset occurredAt)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("TenantId est requis pour un journal d'audit.");

        if (string.IsNullOrWhiteSpace(action) || string.IsNullOrWhiteSpace(entityName))
            throw new DomainException("Action et EntityName sont requis pour un journal d'audit.");

        return new AuditLog
        {
            TenantId = tenantId,
            UserId = userId,
            Action = action.Trim(),
            EntityName = entityName.Trim(),
            EntityId = entityId,
            DetailsJson = detailsJson,
            OccurredAt = occurredAt
        };
    }
}
