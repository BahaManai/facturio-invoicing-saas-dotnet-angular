using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.CatalogItems.Commands.DeleteCatalogItem;

public sealed record DeleteCatalogItemCommand(Guid Id) : IRequest;

public sealed class DeleteCatalogItemCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<DeleteCatalogItemCommand>
{
    public async Task Handle(DeleteCatalogItemCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var item = await dbContext.CatalogItems
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(CatalogItem), request.Id);

        dbContext.CatalogItems.Remove(item);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "CatalogItemArchived",
            nameof(CatalogItem),
            item.Id,
            new { item.Code, item.Name },
            cancellationToken);
    }
}
