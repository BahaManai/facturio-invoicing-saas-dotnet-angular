using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Reminders.Queries.GetReminderById;

public sealed record GetReminderByIdQuery(Guid Id) : IRequest<ReminderDto>;

public sealed class GetReminderByIdQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetReminderByIdQuery, ReminderDto>
{
    public async Task<ReminderDto> Handle(GetReminderByIdQuery request, CancellationToken cancellationToken)
    {
        var reminder = await dbContext.Reminders
            .AsNoTracking()
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .FirstOrDefaultAsync(r => r.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Reminder), request.Id);

        return reminder.ToDto();
    }
}
