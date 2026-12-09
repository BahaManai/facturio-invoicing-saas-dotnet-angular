using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Domain.Tests;

public sealed class TenantTests
{
    [Fact]
    public void Create_ShouldNormalizeFields_WhenValid()
    {
        var tenant = Tenant.Create(
            name: "  Atlas Consulting  ",
            email: "  Contact@Atlas.TN ",
            defaultCurrency: " tnd ",
            defaultVatRate: 19m,
            quotePrefix: " dev ",
            invoicePrefix: " fac ",
            defaultPaymentTermsDays: 30,
            stampDutyAmount: 1.000m,
            taxId: " 1234567/A/M/000 ");

        Assert.Equal("Atlas Consulting", tenant.Name);
        Assert.Equal("contact@atlas.tn", tenant.Email);
        Assert.Equal("TND", tenant.DefaultCurrency);
        Assert.Equal("DEV", tenant.QuotePrefix);
        Assert.Equal("FAC", tenant.InvoicePrefix);
        Assert.Equal("1234567/A/M/000", tenant.TaxId);
        Assert.Equal(1.000m, tenant.StampDutyAmount);
        Assert.True(tenant.IsActive);
    }

    [Theory]
    [InlineData("", "a@b.com", "TND", 19)]
    [InlineData("Acme", "", "TND", 19)]
    [InlineData("Acme", "a@b.com", "EURO", 19)]
    [InlineData("Acme", "a@b.com", "EUR", -1)]
    [InlineData("Acme", "a@b.com", "EUR", 101)]
    public void Create_ShouldThrowDomainException_WhenInvalid(
        string name, string email, string currency, decimal vatRate)
    {
        Assert.Throws<DomainException>(() =>
            Tenant.Create(name, email, currency, vatRate));
    }

    [Fact]
    public void UpdateProfile_ShouldApplyChanges()
    {
        var tenant = Tenant.Create("Acme", "admin@acme.tn");

        tenant.UpdateProfile(
            name: "Acme Digital",
            legalName: "Acme Digital SARL",
            taxId: "998877/B",
            email: "billing@acme.tn",
            phone: "+216 71 000 000",
            address: "10 Rue de la Liberté",
            city: "Tunis",
            country: "Tunisie",
            defaultCurrency: "eur",
            defaultVatRate: 20m,
            quotePrefix: "Q",
            invoicePrefix: "INV",
            defaultPaymentTermsDays: 45,
            stampDutyAmount: 0m,
            bankDetails: "IBAN TN59...",
            legalFooterNote: "Merci de votre confiance");

        Assert.Equal("Acme Digital", tenant.Name);
        Assert.Equal("EUR", tenant.DefaultCurrency);
        Assert.Equal(20m, tenant.DefaultVatRate);
        Assert.Equal("INV", tenant.InvoicePrefix);
        Assert.Equal(45, tenant.DefaultPaymentTermsDays);
    }

    [Fact]
    public void SetLogo_AndRemoveLogo_ShouldUpdateAndClearLogoFields()
    {
        var tenant = Tenant.Create("Acme", "admin@acme.tn");
        var now = new DateTimeOffset(2026, 12, 9, 14, 0, 0, TimeSpan.Zero);

        tenant.SetLogo("tenant_logo_123.png", now);

        Assert.Equal("tenant_logo_123.png", tenant.LogoStorageKey);
        Assert.Equal(now, tenant.LogoUpdatedAt);

        Assert.Throws<DomainException>(() => tenant.SetLogo("   ", now));

        tenant.RemoveLogo();

        Assert.Null(tenant.LogoStorageKey);
        Assert.Null(tenant.LogoUpdatedAt);
    }
}
