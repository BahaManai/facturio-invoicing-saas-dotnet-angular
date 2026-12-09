using System.Text;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Clients.Queries.GetClientStatementPdf;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Features.Tenants.Commands.UploadTenantLogo;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Application.Tests.Accounting;

public sealed class ClientStatementPdfTests
{
    private static readonly byte[] ValidOnePixelPng = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");

    [Fact]
    public async Task GetClientStatementPdf_ShouldRenderValidPdfWithLogo_AndEnforceTenantIsolation()
    {
        using var fixture = new FacturioTestFixture();

        // Tenant A
        var tenantA = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Atlas Relevé SARL", "admin@atlasreleve.tn", "Password123", "Youssef", "M", "TND", 19m, "123/A", StampDutyAmount: 1.000m),
                CancellationToken.None);

        // Tenant B
        var tenantB = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Nova Other SAS", "admin@novaother.fr", "Password123", "Claire", "D", "EUR", 20m),
                CancellationToken.None);

        // Upload real PNG logo for Tenant A
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        await new UploadTenantLogoCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.LogoStorage, fixture.Clock, fixture.AuditService)
            .Handle(new UploadTenantLogoCommand(ValidOnePixelPng, "logo.png"), CancellationToken.None);

        // Create Client A + 2 invoices + 1 payment + 1 excluded draft
        var clientA = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(
                new CreateClientCommand("Carthage Tech SARL", "finance@carthage.tn", "Amine", "+216 71 000 000", "Lac 2", "Tunis", "Tunisie", "456/B"),
                CancellationToken.None);

        var inv1 = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 11, 1), new DateOnly(2026, 12, 1), null, 1.000m, null, true,
                    [new DocumentLineInput(null, "Audit Architecture", 1m, 1500m, 19m)]),
                CancellationToken.None);

        await new RecordPaymentCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService)
            .Handle(
                new RecordPaymentCommand(inv1.Id, 1000.000m, new DateOnly(2026, 11, 20), PaymentMethod.BankTransfer, "VIR-900", "Acompte"),
                CancellationToken.None);

        await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 3), new DateOnly(2027, 1, 3), null, 1.000m, "Brouillon", false,
                    [new DocumentLineInput(null, "Brouillon", 1m, 500m, 19m)]),
                CancellationToken.None);

        var pdf = await new GetClientStatementPdfQueryHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator, fixture.Clock)
            .Handle(new GetClientStatementPdfQuery(clientA.Id), CancellationToken.None);

        Assert.StartsWith("Releve-Carthage-Tech-SARL-", pdf.FileName);
        Assert.EndsWith(".pdf", pdf.FileName);
        Assert.Equal("application/pdf", pdf.ContentType);
        Assert.True(pdf.Content.Length > 1000);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(pdf.Content, 0, 5));

        // Invalid range throws DomainException
        await Assert.ThrowsAsync<DomainException>(() =>
            new GetClientStatementPdfQueryHandler(
                    fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator, fixture.Clock)
                .Handle(new GetClientStatementPdfQuery(clientA.Id, new DateOnly(2026, 12, 31), new DateOnly(2026, 1, 1)), CancellationToken.None));

        // Multi-tenant isolation: Tenant B cannot download Tenant A's client statement
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);
        await Assert.ThrowsAsync<NotFoundException>(() =>
            new GetClientStatementPdfQueryHandler(
                    fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator, fixture.Clock)
                .Handle(new GetClientStatementPdfQuery(clientA.Id), CancellationToken.None));
    }
}
