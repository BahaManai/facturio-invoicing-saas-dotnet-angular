using System.Text;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Dashboard.Queries.GetDashboardMetrics;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Features.PublicPortal.Commands.RespondToPublicQuote;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicInvoice;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicQuote;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicQuotePdf;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Commands.SendQuote;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Facturio.Application.Tests.PortalAndDashboard;

public sealed class PublicPortalAndDashboardTests
{
    [Fact]
    public async Task PublicPortal_ShouldAllowAnonymousQuoteViewPdfAndAcceptanceWithTenantNotification()
    {
        using var fixture = new FacturioTestFixture();
        fixture.Clock.UtcNow = new DateTimeOffset(2026, 12, 5, 14, 0, 0, TimeSpan.Zero);

        var tenant = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(new RegisterTenantCommand("Agence Lumière", "admin@lumiere.tn", "Password123", "L", "M"),
                CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client Public SA", "client@public.tn", "Youssef"), CancellationToken.None);

        var quote = await new CreateQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateQuoteCommand(client.Id, new DateOnly(2026, 12, 5), new DateOnly(2027, 1, 5), null, null, null,
                    [new DocumentLineInput(null, "Design UI/UX", 2m, 300m, 19m)]),
                CancellationToken.None);

        var sent = await new SendQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.PublicTokenGenerator, fixture.Clock, fixture.PdfGenerator,
                fixture.EmailService, fixture.AuditService, NullLogger<SendQuoteCommandHandler>.Instance)
            .Handle(new SendQuoteCommand(quote.Id, SendEmail: false), CancellationToken.None);

        // Bascule en mode ANONYME (comme le client final sur le portail public)
        fixture.CurrentUser.Clear();

        // Jeton invalide -> 404
        await Assert.ThrowsAsync<NotFoundException>(() =>
            new GetPublicQuoteQueryHandler(fixture.DbContext, fixture.Clock)
                .Handle(new GetPublicQuoteQuery("invalid-token"), CancellationToken.None));

        // Lecture devis public + téléchargement PDF public
        var publicQuote = await new GetPublicQuoteQueryHandler(fixture.DbContext, fixture.Clock)
            .Handle(new GetPublicQuoteQuery(sent.PublicToken!), CancellationToken.None);

        Assert.Equal(quote.QuoteNumber, publicQuote.QuoteNumber);
        Assert.Equal("Agence Lumière", publicQuote.Company.Name);
        Assert.True(publicQuote.CanRespond);

        var publicPdf = await new GetPublicQuotePdfQueryHandler(fixture.DbContext, fixture.PdfGenerator)
            .Handle(new GetPublicQuotePdfQuery(sent.PublicToken!), CancellationToken.None);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(publicPdf.Content, 0, 5));

        // Acceptation publique -> met à jour le devis et notifie SignalR uniquement sur tenant.Id
        var respondHandler = new RespondToPublicQuoteCommandHandler(
            fixture.DbContext, fixture.Clock, fixture.AuditService, fixture.NotificationService);

        var accepted = await respondHandler.Handle(
            new RespondToPublicQuoteCommand(sent.PublicToken!, Accept: true, "Youssef DG"),
            CancellationToken.None);

        Assert.Equal(QuoteStatus.Accepted, accepted.Status);
        Assert.False(accepted.CanRespond);
        Assert.Equal("Youssef DG", accepted.AcceptedByName);

        Assert.Single(fixture.NotificationService.Notifications);
        var (notifiedTenantId, evt) = fixture.NotificationService.Notifications[0];
        Assert.Equal(tenant.Tenant.Id, notifiedTenantId);
        Assert.Equal("QuoteAccepted", evt.Type);
        Assert.Equal(quote.Id, evt.EntityId);

        // Interdit une seconde réponse
        await Assert.ThrowsAsync<ConflictException>(() =>
            respondHandler.Handle(new RespondToPublicQuoteCommand(sent.PublicToken!, Accept: true), CancellationToken.None));
    }

    [Fact]
    public async Task DashboardMetrics_ShouldAggregateAccurately_AndIsolateBetweenTenants()
    {
        using var fixture = new FacturioTestFixture();
        fixture.Clock.UtcNow = new DateTimeOffset(2026, 12, 5, 14, 0, 0, TimeSpan.Zero);

        var register = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenantA = await register.Handle(new RegisterTenantCommand("Tenant A", "da@test.tn", "Password123", "A", "A"), CancellationToken.None);
        var tenantB = await register.Handle(new RegisterTenantCommand("Tenant B", "db@test.tn", "Password123", "B", "B"), CancellationToken.None);

        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);

        var clientA = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client A", "ca@test.tn"), CancellationToken.None);

        var createInvoice = new CreateInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);

        // Facture 1 : 1000 HT + 190 TVA = 1190 TTC, payée partiellement (500), non échue
        var inv1 = await createInvoice.Handle(
            new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 31), null, 0m, null, true,
                [new DocumentLineInput(null, "Sprint 1", 1m, 1000m, 19m)]),
            CancellationToken.None);

        await new RecordPaymentCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService)
            .Handle(new RecordPaymentCommand(inv1.Id, 500m, new DateOnly(2026, 12, 2), PaymentMethod.BankTransfer),
                CancellationToken.None);

        // Facture 2 : 200 HT + 38 TVA = 238 TTC, échue (dueDate = 2026-11-20)
        var inv2 = await createInvoice.Handle(
            new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 20), null, 0m, null, true,
                [new DocumentLineInput(null, "Maintenance", 1m, 200m, 19m)]),
            CancellationToken.None);

        // Lecture facture publique anonyme par PublicToken
        fixture.CurrentUser.Clear();
        var publicInv = await new GetPublicInvoiceQueryHandler(fixture.DbContext)
            .Handle(new GetPublicInvoiceQuery(inv1.PublicToken!), CancellationToken.None);
        Assert.Equal(500m, publicInv.AmountPaid);
        Assert.Equal(690m, publicInv.RemainingAmount);

        // KPI de Tenant A
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var metricsA = await new GetDashboardMetricsQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new GetDashboardMetricsQuery(), CancellationToken.None);

        Assert.Equal("TND", metricsA.Currency);
        Assert.Equal(1428m, metricsA.TotalInvoiced);     // 1190 + 238
        Assert.Equal(500m, metricsA.TotalCollected);
        Assert.Equal(928m, metricsA.TotalOutstanding);   // 690 + 238
        Assert.Equal(238m, metricsA.TotalOverdueAmount);
        Assert.Equal(1, metricsA.OverdueInvoicesCount);
        Assert.Equal(1, metricsA.ClientsCount);
        Assert.Equal(6, metricsA.MonthlyRevenue.Count);
        Assert.Equal(2, metricsA.RecentInvoices.Count);
        Assert.Single(metricsA.UrgentOverdueInvoices);
        Assert.Equal(inv2.Id, metricsA.UrgentOverdueInvoices[0].Id);

        // KPI de Tenant B -> strictement à zéro (isolation Multi-Tenant)
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);
        var metricsB = await new GetDashboardMetricsQueryHandler(fixture.DbContext, fixture.CurrentUser, fixture.Clock)
            .Handle(new GetDashboardMetricsQuery(), CancellationToken.None);

        Assert.Equal(0m, metricsB.TotalInvoiced);
        Assert.Equal(0m, metricsB.TotalCollected);
        Assert.Equal(0, metricsB.ClientsCount);
        Assert.Empty(metricsB.RecentInvoices);
    }
}
