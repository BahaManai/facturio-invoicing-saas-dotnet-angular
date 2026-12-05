using System.Net;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Facturio.Application.Features.Quotes.Commands.SendQuote;

public sealed record SendQuoteCommand(Guid Id, bool SendEmail = true) : IRequest<QuoteDto>;

public sealed class SendQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IPublicTokenGenerator publicTokenGenerator,
    IDateTimeProvider dateTimeProvider,
    IPdfDocumentGenerator pdfGenerator,
    IEmailService emailService,
    IAuditService auditService,
    ILogger<SendQuoteCommandHandler> logger)
    : IRequestHandler<SendQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(SendQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var quote = await dbContext.Quotes
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        var token = quote.PublicToken ?? publicTokenGenerator.Generate();
        var expiresAt = dateTimeProvider.UtcNow.AddDays(30);

        quote.MarkAsSent(token, expiresAt);
        await dbContext.SaveChangesAsync(cancellationToken);

        var emailDelivered = false;
        if (request.SendEmail)
        {
            try
            {
                var pdfBytes = pdfGenerator.GenerateQuotePdf(quote, tenant);
                var portalUrl = $"{emailService.PublicPortalBaseUrl}/quotes/{quote.PublicToken}";
                var safeCompany = WebUtility.HtmlEncode(tenant.Name);
                var safeClient = WebUtility.HtmlEncode(quote.Client.ContactName ?? quote.Client.CompanyName);

                var htmlBody = $"""
                    <div style="font-family:Arial,sans-serif;color:#1E293B;line-height:1.6;">
                      <p>Bonjour {safeClient},</p>
                      <p>Veuillez trouver ci-joint notre devis <strong>{quote.QuoteNumber}</strong> d'un montant total de <strong>{quote.TotalAmount:N3} {quote.Currency}</strong> (valable jusqu'au {quote.ValidUntil:dd/MM/yyyy}).</p>
                      <p>Vous pouvez consulter et valider ce devis directement en ligne :</p>
                      <p><a href="{portalUrl}" style="display:inline-block;padding:10px 18px;background:#4F46E5;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;">Consulter &amp; valider le devis</a></p>
                      <p>Cordialement,<br/><strong>{safeCompany}</strong></p>
                    </div>
                    """;

                var plainText =
                    $"Bonjour {quote.Client.ContactName ?? quote.Client.CompanyName},\n\n" +
                    $"Veuillez trouver ci-joint notre devis {quote.QuoteNumber} d'un montant de {quote.TotalAmount:N3} {quote.Currency} (valable jusqu'au {quote.ValidUntil:dd/MM/yyyy}).\n" +
                    $"Lien portail client : {portalUrl}\n\n" +
                    $"Cordialement,\n{tenant.Name}";

                await emailService.SendAsync(
                    new EmailMessage(
                        ToEmail: quote.Client.Email,
                        ToName: quote.Client.CompanyName,
                        Subject: $"Devis {quote.QuoteNumber} — {tenant.Name}",
                        HtmlBody: htmlBody,
                        PlainTextBody: plainText,
                        Attachments: [new EmailAttachment($"{quote.QuoteNumber}.pdf", "application/pdf", pdfBytes)]),
                    cancellationToken);

                emailDelivered = true;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Quote {QuoteNumber} marked as Sent, but email delivery to {Email} failed.", quote.QuoteNumber, quote.Client.Email);
            }
        }

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteSent",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, ClientEmail = quote.Client.Email, EmailDelivered = emailDelivered },
            cancellationToken);

        return quote.ToDto();
    }
}
