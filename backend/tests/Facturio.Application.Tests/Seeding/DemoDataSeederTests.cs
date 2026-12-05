using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Facturio.Application.Tests.Seeding;

public sealed class DemoDataSeederTests
{
    [Fact]
    public async Task SeedAsync_IsIdempotent_AndIsolatesBothDemoTenants()
    {
        using var fixture = new FacturioTestFixture();

        // First run
        await DemoDataSeeder.SeedAsync(
            fixture.DbContext,
            fixture.PasswordHasher,
            fixture.Clock,
            NullLogger.Instance);

        // Second run must not duplicate anything
        await DemoDataSeeder.SeedAsync(
            fixture.DbContext,
            fixture.PasswordHasher,
            fixture.Clock,
            NullLogger.Instance);

        var tenants = await fixture.DbContext.Tenants.ToListAsync();
        Assert.Equal(2, tenants.Count);

        var atlas = tenants.Single(t => t.DefaultCurrency == "TND");
        var nova = tenants.Single(t => t.DefaultCurrency == "EUR");

        var atlasAdmin = await fixture.DbContext.Users
            .IgnoreQueryFilters()
            .SingleAsync(u => u.Email == DemoDataSeeder.AtlasAdminEmail);
        Assert.True(fixture.PasswordHasher.Verify(DemoDataSeeder.DemoPassword, atlasAdmin.PasswordHash));

        // Scope queries to Atlas Digital SARL
        fixture.CurrentUser.SetContext(atlas.Id, atlasAdmin.Id, UserRole.TenantAdmin);
        Assert.Equal(3, await fixture.DbContext.Clients.CountAsync());
        Assert.Equal(4, await fixture.DbContext.CatalogItems.CountAsync());
        Assert.Equal(2, await fixture.DbContext.Quotes.CountAsync());
        Assert.Equal(3, await fixture.DbContext.Invoices.CountAsync());
        Assert.Equal(1, await fixture.DbContext.Reminders.CountAsync());
        Assert.Equal(1, await fixture.DbContext.Invoices.CountAsync(i => i.Status == InvoiceStatus.Overdue));

        // Scope queries to Nova Conseil SAS — zero leakage from Atlas
        var novaAdmin = await fixture.DbContext.Users
            .IgnoreQueryFilters()
            .SingleAsync(u => u.Email == DemoDataSeeder.NovaAdminEmail);
        fixture.CurrentUser.SetContext(nova.Id, novaAdmin.Id, UserRole.TenantAdmin);
        Assert.Equal(2, await fixture.DbContext.Clients.CountAsync());
        Assert.Equal(2, await fixture.DbContext.CatalogItems.CountAsync());
        Assert.Equal(1, await fixture.DbContext.Quotes.CountAsync());
        Assert.Equal(1, await fixture.DbContext.Invoices.CountAsync());
        Assert.Equal(0, await fixture.DbContext.Reminders.CountAsync());
    }
}
