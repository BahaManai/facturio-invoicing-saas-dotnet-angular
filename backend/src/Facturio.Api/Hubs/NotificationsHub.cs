using System.Security.Claims;
using Facturio.Infrastructure.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Facturio.Api.Hubs;

[Authorize]
public sealed class NotificationsHub : Hub
{
    public static string GetTenantGroupName(Guid tenantId) => $"tenant:{tenantId}";

    public override async Task OnConnectedAsync()
    {
        var tenantClaim = Context.User?.FindFirstValue(FacturioClaimTypes.TenantId);
        if (Guid.TryParse(tenantClaim, out var tenantId) && tenantId != Guid.Empty)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, GetTenantGroupName(tenantId));
        }

        await base.OnConnectedAsync();
    }
}
