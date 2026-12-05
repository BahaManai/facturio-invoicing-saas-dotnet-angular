using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Queries.GetQuotes;

public sealed record GetQuotesQuery(
    QuoteStatus? Status = null,
    Guid? ClientId = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20) : IRequest<PagedResult<QuoteSummaryDto>>;

public sealed class GetQuotesQueryValidator : AbstractValidator<GetQuotesQuery>
{
    public GetQuotesQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public sealed class GetQuotesQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetQuotesQuery, PagedResult<QuoteSummaryDto>>
{
    public async Task<PagedResult<QuoteSummaryDto>> Handle(
        GetQuotesQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Client)
            .AsQueryable();

        if (request.Status.HasValue)
            query = query.Where(q => q.Status == request.Status.Value);

        if (request.ClientId.HasValue)
            query = query.Where(q => q.ClientId == request.ClientId.Value);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLowerInvariant();
            query = query.Where(q =>
                q.QuoteNumber.ToLower().Contains(term) ||
                q.Client.CompanyName.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(q => q.IssueDate)
            .ThenByDescending(q => q.QuoteNumber)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<QuoteSummaryDto>(
            items.Select(q => q.ToSummaryDto()).ToList(),
            request.Page,
            request.PageSize,
            totalCount);
    }
}
