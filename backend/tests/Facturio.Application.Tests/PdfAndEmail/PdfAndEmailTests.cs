using System.Text;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Invoices.Commands.SendInvoiceEmail;
using Facturio.Application.Features.Invoices.Queries.GetInvoicePdf;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Queries.GetQuotePdf;
using Facturio.Application.Tests.TestHarness;
using Xunit;

namespace Facturio.Application.Tests.PdfAndEmail;

public sealed class PdfAndEmailTests
{
    [Fact]
    public async Task GenerateQuoteAndInvoicePdf_ShouldProduceValidPdfDocuments_AndSendInvoiceEmailWithAttachment()
    {
        using var fixture = new FacturioTestFixture();

        var tenant = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Studio Facturio", "admin@studio.tn", "Password123", "Baha", "M", "TND", 19m, "12345/A", StampDutyAmount: 1.000m),
                CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client PDF SARL", "pdf@client.tn", "Sami"), CancellationToken.None);

        var quote = await new CreateQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateQuoteCommand(client.Id, new DateOnly(2026, 12, 5), new DateOnly(2027, 1, 5), null, "Merci", "Paiement 30j",
                    [new DocumentLineInput(null, "Développement SaaS", 3m, 450m, 19m, 5m)]),
                CancellationToken.None);

        var quotePdf = await new GetQuotePdfQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator)
            .Handle(new GetQuotePdfQuery(quote.Id), CancellationToken.None);

        Assert.Equal($"{quote.QuoteNumber}.pdf", quotePdf.FileName);
        Assert.True(quotePdf.Content.Length > 1000);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(quotePdf.Content, 0, 5));

        var invoice = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(client.Id, new DateOnly(2026, 12, 5), new DateOnly(2027, 1, 5), null, 1.000m, "Facture phase 1", true,
                    [new DocumentLineInput(null, "Licence annuelle", 1m, 1200m, 19m)]),
                CancellationToken.None);

        var invoicePdf = await new GetInvoicePdfQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator)
            .Handle(new GetInvoicePdfQuery(invoice.Id), CancellationToken.None);

        Assert.Equal($"{invoice.InvoiceNumber}.pdf", invoicePdf.FileName);
        Assert.True(invoicePdf.Content.Length > 1000);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(invoicePdf.Content, 0, 5));

        await new SendInvoiceEmailCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.PdfGenerator, fixture.EmailService, fixture.AuditService)
            .Handle(new SendInvoiceEmailCommand(invoice.Id, "Merci de procéder au virement."), CancellationToken.None);

        Assert.Single(fixture.EmailService.SentMessages);
        var sentEmail = fixture.EmailService.SentMessages[0];
        Assert.Equal("pdf@client.tn", sentEmail.ToEmail);
        Assert.Contains(invoice.InvoiceNumber, sentEmail.Subject);
        Assert.Single(sentEmail.Attachments!);
        Assert.Equal($"{invoice.InvoiceNumber}.pdf", sentEmail.Attachments![0].FileName);
    }
}
