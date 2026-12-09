using System.Text;
using Facturio.Application.Common.Models;
using Facturio.Application.Common.Utilities;
using Facturio.Application.Features.Accounting.Queries.ExportClientsCsv;
using Facturio.Application.Features.Accounting.Queries.ExportInvoicesCsv;
using Facturio.Application.Features.Accounting.Queries.ExportPaymentsCsv;
using Facturio.Application.Features.Accounting.Queries.GetVatSummary;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Invoices.Commands.CancelInvoice;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Application.Tests.Accounting;

public sealed class AccountingAndExportsTests
{
    [Fact]
    public void CsvExportBuilder_ShouldEmitUtf8Bom_EscapeQuotes_AndNeutralizeFormulaInjection()
    {
        var bytes = new CsvExportBuilder()
            .AddHeader("Client", "Notes")
            .AddRow("=CMD|' /C calc'!A0", "Contient;point-virgule et \"guillemets\"")
            .AddRow("+216 71 000 000", "@SUM(A1:A2)")
            .BuildBytes();

        // UTF-8 BOM: EF BB BF
        Assert.True(bytes.Length > 3);
        Assert.Equal(0xEF, bytes[0]);
        Assert.Equal(0xBB, bytes[1]);
        Assert.Equal(0xBF, bytes[2]);

        var text = Encoding.UTF8.GetString(bytes, 3, bytes.Length - 3);
        Assert.Contains("'=CMD|' /C calc'!A0;\"Contient;point-virgule et \"\"guillemets\"\"\"", text);
        Assert.Contains("'+216 71 000 000;'@SUM(A1:A2)", text);
    }

    [Fact]
    public async Task AccountingExportsAndVatSummary_ShouldEnforceTenantIsolation_AndCalculateVatBreakdown()
    {
        using var fixture = new FacturioTestFixture();

        // Tenant A
        var tenantA = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Atlas Compta SARL", "admin@atlascompta.tn", "Password123", "Youssef", "M", "TND", 19m, "123/A", StampDutyAmount: 1.000m),
                CancellationToken.None);

        // Tenant B (must stay completely isolated)
        var tenantB = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Nova Isolée SAS", "admin@novaisolee.fr", "Password123", "Claire", "D", "EUR", 20m),
                CancellationToken.None);

        // Seed data for Tenant B
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);
        var clientB = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Secret Client B", "secret@b.fr", "Marc"), CancellationToken.None);

        await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientB.Id, new DateOnly(2026, 12, 2), new DateOnly(2026, 12, 31), null, 0m, null, true,
                    [new DocumentLineInput(null, "Conseil B", 1m, 5000m, 20m)]),
                CancellationToken.None);

        // Seed data for Tenant A
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var clientA = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(
                new CreateClientCommand("=Client Formula SARL", "finance@clienta.tn", "Amine", "+216 71 123 456", "Rue Lac", "Tunis", "Tunisie", "999/B"),
                CancellationToken.None);

        // 1) Issued invoice with two VAT rates (7% + 19%) + 1.000 TND stamp duty
        var issuedInvoice = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 3), new DateOnly(2027, 1, 2), null, 1.000m, "Facture multi-TVA", true,
                    [
                        new DocumentLineInput(null, "Formation certifiante", 1m, 1000m, 7m),
                        new DocumentLineInput(null, "Développement .NET", 2m, 500m, 19m)
                    ]),
                CancellationToken.None);

        // 2) Draft invoice (must be excluded from VAT summary)
        await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 4), new DateOnly(2027, 1, 3), null, 1.000m, "Brouillon", false,
                    [new DocumentLineInput(null, "Brouillon non comptabilisé", 1m, 9999m, 19m)]),
                CancellationToken.None);

        // 3) Cancelled invoice (must also be excluded from VAT summary)
        var toCancel = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 4), new DateOnly(2027, 1, 3), null, 1.000m, "Annulée", true,
                    [new DocumentLineInput(null, "Ligne annulée", 1m, 8888m, 19m)]),
                CancellationToken.None);

        await new CancelInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CancelInvoiceCommand(toCancel.Id), CancellationToken.None);

        // 4) Record a partial payment in period
        await new RecordPaymentCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService)
            .Handle(
                new RecordPaymentCommand(issuedInvoice.Id, 1200.000m, new DateOnly(2026, 12, 4), PaymentMethod.BankTransfer, "VIR-001", "Acompte"),
                CancellationToken.None);

        // Check VAT summary
        var vat = await new GetVatSummaryQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new GetVatSummaryQuery(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31)), CancellationToken.None);

        Assert.Equal("TND", vat.Currency);
        Assert.Equal(1, vat.InvoicesCount); // Draft & Cancelled excluded
        Assert.Equal(2000.000m, vat.TotalHt);
        Assert.Equal(260.000m, vat.TotalVat); // 70 + 190
        Assert.Equal(1.000m, vat.TotalStampDuty);
        Assert.Equal(2261.000m, vat.TotalTtc);
        Assert.Equal(1200.000m, vat.TotalCollectedInPeriod);
        Assert.Equal(2, vat.ByVatRate.Count);
        Assert.Equal(7m, vat.ByVatRate[0].VatRate);
        Assert.Equal(70.000m, vat.ByVatRate[0].VatAmount);
        Assert.Equal(19m, vat.ByVatRate[1].VatRate);
        Assert.Equal(190.000m, vat.ByVatRate[1].VatAmount);

        // Invalid date range throws DomainException
        await Assert.ThrowsAsync<DomainException>(() =>
            new GetVatSummaryQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
                .Handle(new GetVatSummaryQuery(new DateOnly(2026, 12, 31), new DateOnly(2026, 12, 1)), CancellationToken.None));

        // Check Invoices CSV export
        var invoicesCsv = await new ExportInvoicesCsvQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new ExportInvoicesCsvQuery(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31)), CancellationToken.None);
        var invoicesText = Encoding.UTF8.GetString(invoicesCsv.Content, 3, invoicesCsv.Content.Length - 3);
        Assert.Contains(issuedInvoice.InvoiceNumber, invoicesText);
        Assert.Contains("'=Client Formula SARL", invoicesText);
        Assert.DoesNotContain("Secret Client B", invoicesText);

        // Check Payments CSV export
        var paymentsCsv = await new ExportPaymentsCsvQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new ExportPaymentsCsvQuery(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31)), CancellationToken.None);
        var paymentsText = Encoding.UTF8.GetString(paymentsCsv.Content, 3, paymentsCsv.Content.Length - 3);
        Assert.Contains("VIR-001", paymentsText);
        Assert.Contains("Virement bancaire", paymentsText);
        Assert.DoesNotContain("Secret Client B", paymentsText);

        // Check Clients CSV export
        var clientsCsv = await new ExportClientsCsvQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new ExportClientsCsvQuery(), CancellationToken.None);
        var clientsText = Encoding.UTF8.GetString(clientsCsv.Content, 3, clientsCsv.Content.Length - 3);
        Assert.Contains("'=Client Formula SARL", clientsText);
        Assert.Contains("'+216 71 123 456", clientsText);
        Assert.DoesNotContain("Secret Client B", clientsText);
    }
}
