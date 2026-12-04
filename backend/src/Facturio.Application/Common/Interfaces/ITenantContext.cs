using Facturio.Domain.Exceptions;

namespace Facturio.Application.Common.Interfaces;

public interface ITenantContext
{
    Guid? TenantId { get; }
    bool HasTenant => TenantId.HasValue && TenantId.Value != Guid.Empty;

    Guid GetRequiredTenantId()
    {
        if (!HasTenant)
            throw new UnauthorizedException("Contexte entreprise (Tenant) introuvable pour cette requête.");

        return TenantId!.Value;
    }
}
