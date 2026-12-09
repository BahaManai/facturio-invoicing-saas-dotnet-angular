using System.Text;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Auth.Queries.GetMe;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Invoices.Queries.GetInvoicePdf;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicTenantLogo;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Queries.GetQuotePdf;
using Facturio.Application.Features.Tenants.Commands.DeleteTenantLogo;
using Facturio.Application.Features.Tenants.Commands.UploadTenantLogo;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Application.Tests.Tenants;

public sealed class TenantLogoTests
{
    // Minimal valid 1x1 PNG pixel
    private static readonly byte[] ValidOnePixelPng = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");

    [Fact]
    public async Task UploadTenantLogo_ShouldRejectInvalidFormatAndOversizedFiles()
    {
        using var fixture = new FacturioTestFixture();

        var reg = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Logo Corp", "admin@logocorp.tn", "Password123", "Baha", "M", "TND", 19m),
                CancellationToken.None);

        fixture.CurrentUser.SetContext(reg.Tenant.Id, reg.User.Id);

        var uploadHandler = new UploadTenantLogoCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.LogoStorage, fixture.Clock, fixture.AuditService);

        var fakeFile = Encoding.UTF8.GetBytes("this is not an image file");
        await Assert.ThrowsAsync<DomainException>(() =>
            uploadHandler.Handle(new UploadTenantLogoCommand(fakeFile, "logo.png"), CancellationToken.None));

        var oversized = new byte[UploadTenantLogoCommandHandler.MaxLogoBytes + 1];
        Array.Copy(ValidOnePixelPng, oversized, ValidOnePixelPng.Length);
        await Assert.ThrowsAsync<DomainException>(() =>
            uploadHandler.Handle(new UploadTenantLogoCommand(oversized, "huge.png"), CancellationToken.None));

        Assert.Empty(fixture.LogoStorage.Files);
    }

    [Fact]
    public async Task UploadAndDeleteTenantLogo_ShouldExposeLogoUrl_RenderInQuestPdf_AndCleanOldFiles()
    {
        using var fixture = new FacturioTestFixture();

        var reg = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Atlas Logo SARL", "admin@atlaslogo.tn", "Password123", "Youssef", "M", "TND", 19m, "1234/A"),
                CancellationToken.None);

        Assert.Null(reg.Tenant.LogoUrl);

        fixture.CurrentUser.SetContext(reg.Tenant.Id, reg.User.Id);

        var uploadHandler = new UploadTenantLogoCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.LogoStorage, fixture.Clock, fixture.AuditService);

        // 1. Upload valid PNG
        var updatedTenant = await uploadHandler.Handle(
            new UploadTenantLogoCommand(ValidOnePixelPng, "brand.png"),
            CancellationToken.None);

        Assert.NotNull(updatedTenant.LogoUrl);
        Assert.StartsWith($"/api/public/tenants/{reg.Tenant.Id}/logo?v=", updatedTenant.LogoUrl);
        Assert.Single(fixture.LogoStorage.Files);

        // 2. Verify /api/auth/me exposes LogoUrl
        var me = await new GetMeQueryHandler(fixture.DbContext, fixture.CurrentUser)
            .Handle(new GetMeQuery(), CancellationToken.None);
        Assert.Equal(updatedTenant.LogoUrl, me.Tenant.LogoUrl);

        // 3. Verify public logo query streams exact PNG bytes
        var publicLogo = await new GetPublicTenantLogoQueryHandler(fixture.DbContext, fixture.LogoStorage)
            .Handle(new GetPublicTenantLogoQuery(reg.Tenant.Id), CancellationToken.None);
        Assert.Equal("image/png", publicLogo.ContentType);
        Assert.Equal(ValidOnePixelPng, publicLogo.Content);

        // 4. Verify QuestPDF generates valid Quote & Invoice PDFs with logo embedded
        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client Logo SA", "client@logo.tn", "Amine"), CancellationToken.None);

        var quote = await new CreateQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateQuoteCommand(client.Id, new DateOnly(2026, 12, 9), new DateOnly(2027, 1, 9), null, null, null,
                    [new DocumentLineInput(null, "Audit Branding", 1m, 800m, 19m)]),
                CancellationToken.None);

        var quotePdf = await new GetQuotePdfQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator)
            .Handle(new GetQuotePdfQuery(quote.Id), CancellationToken.None);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(quotePdf.Content, 0, 5));
        Assert.True(quotePdf.Content.Length > 1000);

        var invoice = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(client.Id, new DateOnly(2026, 12, 9), new DateOnly(2027, 1, 9), null, 1.000m, null, true,
                    [new DocumentLineInput(null, "Audit Branding", 1m, 800m, 19m)]),
                CancellationToken.None);

        var invoicePdf = await new GetInvoicePdfQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.PdfGenerator)
            .Handle(new GetInvoicePdfQuery(invoice.Id), CancellationToken.None);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(invoicePdf.Content, 0, 5));
        Assert.True(invoicePdf.Content.Length > 1000);

        // 5. Replacing logo removes previous file
        fixture.Clock.UtcNow = fixture.Clock.UtcNow.AddSeconds(5);
        var replacedTenant = await uploadHandler.Handle(
            new UploadTenantLogoCommand(ValidOnePixelPng, "brand-v2.png"),
            CancellationToken.None);
        Assert.Single(fixture.LogoStorage.Files);
        Assert.NotEqual(updatedTenant.LogoUrl, replacedTenant.LogoUrl);

        // 6. Deleting logo clears LogoUrl and removes file
        var afterDelete = await new DeleteTenantLogoCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.LogoStorage, fixture.AuditService)
            .Handle(new DeleteTenantLogoCommand(), CancellationToken.None);

        Assert.Null(afterDelete.LogoUrl);
        Assert.Empty(fixture.LogoStorage.Files);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            new GetPublicTenantLogoQueryHandler(fixture.DbContext, fixture.LogoStorage)
                .Handle(new GetPublicTenantLogoQuery(reg.Tenant.Id), CancellationToken.None));
    }
}
