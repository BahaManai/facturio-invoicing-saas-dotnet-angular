using System.Security.Claims;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Enums;
using Microsoft.AspNetCore.Http;

namespace Facturio.Infrastructure.Security;

public sealed class HttpContextCurrentUserService(IHttpContextAccessor httpContextAccessor)
    : ICurrentUserService, ITenantContext
{
    private ClaimsPrincipal? Principal => httpContextAccessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? UserId
    {
        get
        {
            var raw = Principal?.FindFirstValue(ClaimTypes.NameIdentifier)
                      ?? Principal?.FindFirstValue("sub");
            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }

    public Guid? TenantId
    {
        get
        {
            var raw = Principal?.FindFirstValue(FacturioClaimTypes.TenantId);
            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }

    public UserRole? Role
    {
        get
        {
            var raw = Principal?.FindFirstValue(ClaimTypes.Role);
            return Enum.TryParse<UserRole>(raw, ignoreCase: true, out var role) ? role : null;
        }
    }
}
