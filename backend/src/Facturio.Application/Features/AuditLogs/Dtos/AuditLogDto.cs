using Facturio.Domain.Entities;

namespace Facturio.Application.Features.AuditLogs.Dtos;

public sealed record AuditLogDto(
    Guid Id,
    Guid? UserId,
    string Action,
    string EntityName,
    Guid? EntityId,
    string? DetailsJson,
    DateTimeOffset OccurredAt);

public static class AuditLogMappings
{
    public static AuditLogDto ToDto(this AuditLog log) => new(
        log.Id,
        log.UserId,
        log.Action,
        log.EntityName,
        log.EntityId,
        log.DetailsJson,
        log.OccurredAt);
}
