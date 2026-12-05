using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.CatalogItems.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.CatalogItems.Queries.GetCatalogItemById;

public sealed record GetCatalogItemByIdQuery(Guid Id) : IRequest<CatalogItemDto>;

public sealed class GetCatalogItemByIdQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetCatalogItemByIdQuery, CatalogItemDto>
{
    public async Task<CatalogItemDto> Handle(GetCatalogItemByIdQuery request, CancellationToken cancellationToken)
    {
        var item = await dbContext.CatalogItems
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(CatalogItem), request.Id);

        return item.ToDto();
    }
}
