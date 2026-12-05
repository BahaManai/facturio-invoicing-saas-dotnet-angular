using Facturio.Application.Common.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace Facturio.Api.Hubs;

public sealed class SignalRTenantNotificationService(
    IHubContext<NotificationsHub> hubContext)
    : ITenantNotificationService
{
    public Task NotifyTenantAsync(
        Guid tenantId,
        TenantNotificationEvent notification,
        CancellationToken cancellationToken = default)
    {
        return hubContext.Clients
            .Group(NotificationsHub.GetTenantGroupName(tenantId))
            .SendAsync("TenantNotification", notification, cancellationToken);
    }
}
