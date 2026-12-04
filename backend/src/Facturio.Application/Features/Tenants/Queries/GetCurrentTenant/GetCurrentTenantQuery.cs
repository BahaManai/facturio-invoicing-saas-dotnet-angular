using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Tenants.Queries.GetCurrentTenant;

public sealed record GetCurrentTenantQuery : IRequest<TenantDto>;

public sealed class GetCurrentTenantQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext)
    : IRequestHandler<GetCurrentTenantQuery, TenantDto>
{
    public async Task<TenantDto> Handle(GetCurrentTenantQuery request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        return tenant.ToDto();
    }
}
