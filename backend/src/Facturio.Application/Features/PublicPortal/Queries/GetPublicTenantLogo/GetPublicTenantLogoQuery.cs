using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Queries.GetPublicTenantLogo;

public sealed record GetPublicTenantLogoQuery(Guid TenantId) : IRequest<StoredLogoFile>;

public sealed class GetPublicTenantLogoQueryHandler(
    IApplicationDbContext dbContext,
    ITenantLogoStorage logoStorage)
    : IRequestHandler<GetPublicTenantLogoQuery, StoredLogoFile>
{
    public async Task<StoredLogoFile> Handle(GetPublicTenantLogoQuery request, CancellationToken cancellationToken)
    {
        var storageKey = await dbContext.Tenants
            .AsNoTracking()
            .Where(t => t.Id == request.TenantId && t.IsActive)
            .Select(t => t.LogoStorageKey)
            .FirstOrDefaultAsync(cancellationToken);

        if (string.IsNullOrWhiteSpace(storageKey))
            throw new NotFoundException(nameof(Tenant), request.TenantId);

        var file = await logoStorage.ReadAsync(storageKey, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), request.TenantId);

        return file;
    }
}
