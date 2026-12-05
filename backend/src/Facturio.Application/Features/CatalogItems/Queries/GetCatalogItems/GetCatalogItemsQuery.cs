using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.CatalogItems.Dtos;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.CatalogItems.Queries.GetCatalogItems;

public sealed record GetCatalogItemsQuery(
    string? Search = null,
    bool? ActiveOnly = null,
    int Page = 1,
    int PageSize = 20) : IRequest<PagedResult<CatalogItemDto>>;

public sealed class GetCatalogItemsQueryValidator : AbstractValidator<GetCatalogItemsQuery>
{
    public GetCatalogItemsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public sealed class GetCatalogItemsQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetCatalogItemsQuery, PagedResult<CatalogItemDto>>
{
    public async Task<PagedResult<CatalogItemDto>> Handle(
        GetCatalogItemsQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.CatalogItems.AsNoTracking();

        if (request.ActiveOnly == true)
            query = query.Where(c => c.IsActive);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.Name.ToLower().Contains(term) ||
                (c.Code != null && c.Code.ToLower().Contains(term)) ||
                (c.Description != null && c.Description.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderBy(c => c.Name)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<CatalogItemDto>(
            items.Select(c => c.ToDto()).ToList(),
            request.Page,
            request.PageSize,
            totalCount);
    }
}
