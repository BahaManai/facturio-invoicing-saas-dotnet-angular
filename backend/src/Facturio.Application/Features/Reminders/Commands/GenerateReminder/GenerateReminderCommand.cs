using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Reminders.Commands.GenerateReminder;

public sealed record GenerateReminderCommand(
    Guid InvoiceId,
    ReminderLevel? Level = null) : IRequest<ReminderDto>;

public sealed class GenerateReminderCommandValidator : AbstractValidator<GenerateReminderCommand>
{
    public GenerateReminderCommandValidator()
    {
        RuleFor(x => x.InvoiceId).NotEmpty();
        RuleFor(x => x.Level).IsInEnum().When(x => x.Level.HasValue);
    }
}

public sealed class GenerateReminderCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAiService aiService,
    IEmailService emailService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<GenerateReminderCommand, ReminderDto>
{
    public async Task<ReminderDto> Handle(GenerateReminderCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var invoice = await dbContext.Invoices
            .Include(i => i.Client)
            .FirstOrDefaultAsync(i => i.Id == request.InvoiceId, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.InvoiceId);

        if (invoice.Status is InvoiceStatus.Draft or InvoiceStatus.Paid or InvoiceStatus.Cancelled)
            throw new ConflictException($"Impossible de générer une relance pour une facture au statut '{invoice.Status}'.");

        var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);
        var daysOverdue = Math.Max(0, today.DayNumber - invoice.DueDate.DayNumber);

        var level = request.Level ?? (daysOverdue switch
        {
            >= 30 => ReminderLevel.FinalNotice,
            >= 15 => ReminderLevel.Formal,
            _ => ReminderLevel.Friendly
        });

        var existing = await dbContext.Reminders
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .FirstOrDefaultAsync(r => r.InvoiceId == invoice.Id && r.Level == level, cancellationToken);

        if (existing is not null && existing.Status == ReminderStatus.Sent)
            throw new ConflictException($"Une relance de niveau '{level}' a déjà été envoyée pour la facture '{invoice.InvoiceNumber}'.");

        var publicUrl = string.IsNullOrWhiteSpace(invoice.PublicToken)
            ? null
            : $"{emailService.PublicPortalBaseUrl}/invoices/{invoice.PublicToken}";

        var generated = await aiService.GenerateReminderDraftAsync(
            new ReminderGenerationContext(
                tenant.Name,
                invoice.Client.ContactName ?? invoice.Client.CompanyName,
                invoice.InvoiceNumber,
                invoice.Currency,
                invoice.TotalAmount,
                invoice.RemainingAmount,
                invoice.DueDate,
                daysOverdue,
                level,
                publicUrl),
            cancellationToken);

        Reminder reminder;
        if (existing is not null)
        {
            existing.UpdateDraft(generated.Subject, generated.Content);
            reminder = existing;
        }
        else
        {
            reminder = Reminder.CreateDraft(
                tenantId,
                invoice.Id,
                level,
                daysOverdue,
                invoice.Client.Email,
                generated.Subject,
                generated.Content,
                generated.IsAiGenerated);

            dbContext.Reminders.Add(reminder);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "ReminderDraftGenerated",
            nameof(Reminder),
            reminder.Id,
            new { invoice.InvoiceNumber, Level = level.ToString(), generated.IsAiGenerated, generated.ProviderUsed },
            cancellationToken);

        var loaded = await dbContext.Reminders
            .AsNoTracking()
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .FirstAsync(r => r.Id == reminder.Id, cancellationToken);

        return loaded.ToDto();
    }
}
