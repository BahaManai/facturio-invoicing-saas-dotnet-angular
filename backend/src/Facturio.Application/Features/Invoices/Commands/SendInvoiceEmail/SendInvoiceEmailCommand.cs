using System.Net;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Commands.SendInvoiceEmail;

public sealed record SendInvoiceEmailCommand(
    Guid Id,
    string? CustomMessage = null) : IRequest;

public sealed class SendInvoiceEmailCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IPdfDocumentGenerator pdfGenerator,
    IEmailService emailService,
    IAuditService auditService)
    : IRequestHandler<SendInvoiceEmailCommand>
{
    public async Task Handle(SendInvoiceEmailCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var invoice = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .Include(i => i.Items)
            .FirstOrDefaultAsync(i => i.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.Id);

        if (invoice.Status is InvoiceStatus.Draft or InvoiceStatus.Cancelled)
            throw new ConflictException($"Impossible d'envoyer par e-mail une facture au statut '{invoice.Status}'.");

        var pdfBytes = pdfGenerator.GenerateInvoicePdf(invoice, tenant);
        var portalUrl = string.IsNullOrWhiteSpace(invoice.PublicToken)
            ? null
            : $"{emailService.PublicPortalBaseUrl}/invoices/{invoice.PublicToken}";

        var safeCompany = WebUtility.HtmlEncode(tenant.Name);
        var safeClient = WebUtility.HtmlEncode(invoice.Client.ContactName ?? invoice.Client.CompanyName);
        var safeNote = string.IsNullOrWhiteSpace(request.CustomMessage)
            ? string.Empty
            : $"<p>{WebUtility.HtmlEncode(request.CustomMessage)}</p>";
        var portalBlock = portalUrl is null
            ? string.Empty
            : $"<p><a href=\"{portalUrl}\" style=\"color:#4F46E5;font-weight:600;\">Consulter la facture en ligne</a></p>";

        var htmlBody = $"""
            <div style="font-family:Arial,sans-serif;color:#1E293B;line-height:1.6;">
              <p>Bonjour {safeClient},</p>
              <p>Veuillez trouver ci-joint votre facture <strong>{invoice.InvoiceNumber}</strong> d'un montant total de <strong>{invoice.TotalAmount:N3} {invoice.Currency}</strong> (échéance le {invoice.DueDate:dd/MM/yyyy}).</p>
              {safeNote}
              {portalBlock}
              <p>Cordialement,<br/><strong>{safeCompany}</strong></p>
            </div>
            """;

        var plainText =
            $"Bonjour {invoice.Client.ContactName ?? invoice.Client.CompanyName},\n\n" +
            $"Veuillez trouver ci-joint votre facture {invoice.InvoiceNumber} d'un montant de {invoice.TotalAmount:N3} {invoice.Currency} (échéance : {invoice.DueDate:dd/MM/yyyy}).\n" +
            (string.IsNullOrWhiteSpace(request.CustomMessage) ? string.Empty : $"\n{request.CustomMessage}\n") +
            (portalUrl is null ? string.Empty : $"\nLien de consultation : {portalUrl}\n") +
            $"\nCordialement,\n{tenant.Name}";

        await emailService.SendAsync(
            new EmailMessage(
                ToEmail: invoice.Client.Email,
                ToName: invoice.Client.CompanyName,
                Subject: $"Facture {invoice.InvoiceNumber} — {tenant.Name}",
                HtmlBody: htmlBody,
                PlainTextBody: plainText,
                Attachments: [new EmailAttachment($"{invoice.InvoiceNumber}.pdf", "application/pdf", pdfBytes)]),
            cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "InvoiceEmailSent",
            nameof(Invoice),
            invoice.Id,
            new { invoice.InvoiceNumber, Recipient = invoice.Client.Email },
            cancellationToken);
    }
}
