namespace Facturio.Application.Common.Interfaces;

public sealed record TenantNotificationEvent(
    string Type,
    string Title,
    string Message,
    Guid? EntityId,
    DateTimeOffset OccurredAt);

public interface ITenantNotificationService
{
    Task NotifyTenantAsync(
        Guid tenantId,
        TenantNotificationEvent notification,
        CancellationToken cancellationToken = default);
}
