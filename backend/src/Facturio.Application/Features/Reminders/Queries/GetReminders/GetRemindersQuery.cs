using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Reminders.Queries.GetReminders;

public sealed record GetRemindersQuery(
    ReminderStatus? Status = null,
    ReminderLevel? Level = null,
    Guid? InvoiceId = null,
    int Page = 1,
    int PageSize = 20) : IRequest<PagedResult<ReminderDto>>;

public sealed class GetRemindersQueryValidator : AbstractValidator<GetRemindersQuery>
{
    public GetRemindersQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

public sealed class GetRemindersQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetRemindersQuery, PagedResult<ReminderDto>>
{
    public async Task<PagedResult<ReminderDto>> Handle(
        GetRemindersQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Reminders
            .AsNoTracking()
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .AsQueryable();

        if (request.Status.HasValue)
            query = query.Where(r => r.Status == request.Status.Value);

        if (request.Level.HasValue)
            query = query.Where(r => r.Level == request.Level.Value);

        if (request.InvoiceId.HasValue)
            query = query.Where(r => r.InvoiceId == request.InvoiceId.Value);

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(r => r.DaysOverdue)
            .ThenByDescending(r => r.Level)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<ReminderDto>(
            items.Select(r => r.ToDto()).ToList(),
            request.Page,
            request.PageSize,
            totalCount);
    }
}
