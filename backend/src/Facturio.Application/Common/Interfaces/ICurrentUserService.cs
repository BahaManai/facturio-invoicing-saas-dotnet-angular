using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Application.Common.Interfaces;

public interface ICurrentUserService
{
    Guid? UserId { get; }
    Guid? TenantId { get; }
    UserRole? Role { get; }
    bool IsAuthenticated { get; }

    Guid GetRequiredUserId()
    {
        if (!UserId.HasValue || UserId.Value == Guid.Empty)
            throw new UnauthorizedException("Utilisateur authentifié requis.");

        return UserId.Value;
    }
}
