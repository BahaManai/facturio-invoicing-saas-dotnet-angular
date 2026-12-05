using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Queries.GetInvoices;

public sealed record GetInvoicesQuery(
    InvoiceStatus? Status = null,
    Guid? ClientId = null,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null,
    bool OverdueOnly = false,
    string? Search = null,
    int Page = 1,
    int PageSize = 20) : IRequest<PagedResult<InvoiceSummaryDto>>;

public sealed class GetInvoicesQueryValidator : AbstractValidator<GetInvoicesQuery>
{
    public GetInvoicesQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public sealed class GetInvoicesQueryHandler(
    IApplicationDbContext dbContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<GetInvoicesQuery, PagedResult<InvoiceSummaryDto>>
{
    public async Task<PagedResult<InvoiceSummaryDto>> Handle(
        GetInvoicesQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .AsQueryable();

        if (request.Status.HasValue)
            query = query.Where(i => i.Status == request.Status.Value);

        if (request.ClientId.HasValue)
            query = query.Where(i => i.ClientId == request.ClientId.Value);

        if (request.FromDate.HasValue)
            query = query.Where(i => i.IssueDate >= request.FromDate.Value);

        if (request.ToDate.HasValue)
            query = query.Where(i => i.IssueDate <= request.ToDate.Value);

        if (request.OverdueOnly)
        {
            var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);
            query = query.Where(i =>
                i.Status == InvoiceStatus.Overdue ||
                ((i.Status == InvoiceStatus.Issued || i.Status == InvoiceStatus.PartiallyPaid) && i.DueDate < today));
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var term = request.Search.Trim().ToLowerInvariant();
            query = query.Where(i =>
                i.InvoiceNumber.ToLower().Contains(term) ||
                i.Client.CompanyName.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(i => i.IssueDate)
            .ThenByDescending(i => i.InvoiceNumber)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<InvoiceSummaryDto>(
            items.Select(i => i.ToSummaryDto()).ToList(),
            request.Page,
            request.PageSize,
            totalCount);
    }
}
