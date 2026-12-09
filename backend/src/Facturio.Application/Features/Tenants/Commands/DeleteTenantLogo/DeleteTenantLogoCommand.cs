using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Tenants.Commands.DeleteTenantLogo;

public sealed record DeleteTenantLogoCommand : IRequest<TenantDto>;

public sealed class DeleteTenantLogoCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    ITenantLogoStorage logoStorage,
    IAuditService auditService)
    : IRequestHandler<DeleteTenantLogoCommand, TenantDto>
{
    public async Task<TenantDto> Handle(DeleteTenantLogoCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var previousStorageKey = tenant.LogoStorageKey;
        if (!string.IsNullOrWhiteSpace(previousStorageKey))
        {
            tenant.RemoveLogo();
            await dbContext.SaveChangesAsync(cancellationToken);
            await logoStorage.DeleteAsync(previousStorageKey, cancellationToken);

            await auditService.LogAsync(
                tenantId,
                currentUserService.UserId,
                "TenantLogoDeleted",
                nameof(Tenant),
                tenant.Id,
                new { deleted = true },
                cancellationToken);
        }

        return tenant.ToDto();
    }
}
