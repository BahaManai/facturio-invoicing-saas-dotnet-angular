using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Reminders.Commands.UpdateReminder;

public sealed record UpdateReminderCommand(
    Guid Id,
    string Subject,
    string Content) : IRequest<ReminderDto>;

public sealed class UpdateReminderCommandValidator : AbstractValidator<UpdateReminderCommand>
{
    public UpdateReminderCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Subject).NotEmpty().WithMessage("L'objet est requis.").MaximumLength(300);
        RuleFor(x => x.Content).NotEmpty().WithMessage("Le contenu est requis.").MaximumLength(8000);
    }
}

public sealed class UpdateReminderCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateReminderCommand, ReminderDto>
{
    public async Task<ReminderDto> Handle(UpdateReminderCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var reminder = await dbContext.Reminders
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .FirstOrDefaultAsync(r => r.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Reminder), request.Id);

        reminder.UpdateDraft(request.Subject, request.Content);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "ReminderDraftUpdated",
            nameof(Reminder),
            reminder.Id,
            new { reminder.Invoice.InvoiceNumber, Level = reminder.Level.ToString() },
            cancellationToken);

        return reminder.ToDto();
    }
}
