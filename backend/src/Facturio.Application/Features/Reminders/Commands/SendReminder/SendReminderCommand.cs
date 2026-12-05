using System.Net;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Reminders.Commands.SendReminder;

public sealed record SendReminderCommand(Guid Id) : IRequest<ReminderDto>;

public sealed class SendReminderCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IPdfDocumentGenerator pdfGenerator,
    IEmailService emailService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<SendReminderCommand, ReminderDto>
{
    public async Task<ReminderDto> Handle(SendReminderCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var reminder = await dbContext.Reminders
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Client)
            .Include(r => r.Invoice)
            .ThenInclude(i => i.Items)
            .FirstOrDefaultAsync(r => r.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Reminder), request.Id);

        if (reminder.Status == ReminderStatus.Sent)
            throw new ConflictException("Cette relance a déjà été envoyée.");

        if (reminder.Invoice.Status is InvoiceStatus.Paid or InvoiceStatus.Cancelled or InvoiceStatus.Draft)
            throw new ConflictException(
                $"Impossible d'envoyer une relance : la facture '{reminder.Invoice.InvoiceNumber}' est au statut '{reminder.Invoice.Status}'.");

        var pdfBytes = pdfGenerator.GenerateInvoicePdf(reminder.Invoice, tenant);
        var htmlContent = WebUtility.HtmlEncode(reminder.GeneratedContent)
            .Replace("\r\n", "<br/>")
            .Replace("\n", "<br/>");

        var htmlBody = $"""
            <div style="font-family:Arial,sans-serif;color:#1E293B;line-height:1.6;">
              {htmlContent}
            </div>
            """;

        try
        {
            await emailService.SendAsync(
                new EmailMessage(
                    ToEmail: reminder.RecipientEmail,
                    ToName: reminder.Invoice.Client.CompanyName,
                    Subject: reminder.Subject,
                    HtmlBody: htmlBody,
                    PlainTextBody: reminder.GeneratedContent,
                    Attachments: [new EmailAttachment($"{reminder.Invoice.InvoiceNumber}.pdf", "application/pdf", pdfBytes)]),
                cancellationToken);

            reminder.MarkAsSent(currentUserService.UserId, dateTimeProvider.UtcNow);
            await dbContext.SaveChangesAsync(cancellationToken);

            await auditService.LogAsync(
                tenantId,
                currentUserService.UserId,
                "ReminderSent",
                nameof(Reminder),
                reminder.Id,
                new { reminder.Invoice.InvoiceNumber, reminder.RecipientEmail, Level = reminder.Level.ToString() },
                cancellationToken);

            return reminder.ToDto();
        }
        catch (Exception ex) when (ex is not DomainException)
        {
            reminder.MarkAsFailed(ex.Message);
            await dbContext.SaveChangesAsync(cancellationToken);
            throw new DomainException($"Échec lors de l'envoi de la relance par e-mail : {ex.Message}");
        }
    }
}
