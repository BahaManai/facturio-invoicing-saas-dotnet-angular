using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Invoices.Queries.GetInvoiceById;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Commands.SendQuote;
using Facturio.Application.Features.Quotes.Queries.GetQuoteById;
using Facturio.Application.Features.Reminders.Commands.GenerateReminder;
using Facturio.Application.Features.Reminders.Commands.RunOverdueScan;
using Facturio.Application.Features.Reminders.Commands.SendReminder;
using Facturio.Application.Features.Reminders.Commands.UpdateReminder;
using Facturio.Application.Features.Reminders.Queries.GetReminders;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Facturio.Application.Tests.Reminders;

public sealed class RemindersAndOverdueScannerTests
{
    [Fact]
    public async Task OverdueScanner_ShouldMarkOverdueInvoicesDraftEscalatedRemindersWithoutDuplicatesAndExpireQuotes()
    {
        using var fixture = new FacturioTestFixture();
        fixture.Clock.UtcNow = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);

        var tenant = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(new RegisterTenantCommand("Agence Relance", "admin@relance.tn", "Password123", "A", "B"),
                CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client Retard SARL", "retard@client.tn", "Omar"), CancellationToken.None);

        var createInvoice = new CreateInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);

        // Facture 1 : échue depuis 5 jours -> doit passer Overdue + générer Friendly (J+3)
        var invFriendly = await createInvoice.Handle(
            new CreateInvoiceCommand(client.Id, new DateOnly(2026, 11, 15), new DateOnly(2026, 12, 15), null, 0m, null, true,
                [new DocumentLineInput(null, "Audit", 1m, 800m, 19m)]),
            CancellationToken.None);

        // Facture 2 : échue depuis 35 jours -> doit passer Overdue + générer FinalNotice (J+30)
        var invFinal = await createInvoice.Handle(
            new CreateInvoiceCommand(client.Id, new DateOnly(2026, 10, 15), new DateOnly(2026, 11, 15), null, 0m, null, true,
                [new DocumentLineInput(null, "Développement", 1m, 2000m, 19m)]),
            CancellationToken.None);

        // Devis envoyé dont ValidUntil est dépassé -> doit expirer
        var quote = await new CreateQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateQuoteCommand(client.Id, new DateOnly(2026, 11, 1), new DateOnly(2026, 12, 1), null, null, null,
                    [new DocumentLineInput(null, "Offre", 1m, 500m, 19m)]),
                CancellationToken.None);

        await new SendQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.PublicTokenGenerator, fixture.Clock, fixture.PdfGenerator,
                fixture.EmailService, fixture.AuditService, NullLogger<SendQuoteCommandHandler>.Instance)
            .Handle(new SendQuoteCommand(quote.Id, SendEmail: false), CancellationToken.None);

        // 1er scan (exécuté sans contexte HTTP, comme le BackgroundService)
        fixture.CurrentUser.Clear();
        var scan1 = await fixture.OverdueScanner.ScanAsync(null, CancellationToken.None);

        Assert.Equal(2, scan1.InvoicesMarkedOverdue);
        Assert.Equal(2, scan1.RemindersDrafted);
        Assert.Equal(1, scan1.QuotesMarkedExpired);

        // 2e scan le même jour : idempotent -> 0 doublon !
        var scan2 = await fixture.OverdueScanner.ScanAsync(null, CancellationToken.None);
        Assert.Equal(0, scan2.InvoicesMarkedOverdue);
        Assert.Equal(0, scan2.RemindersDrafted);
        Assert.Equal(0, scan2.QuotesMarkedExpired);

        // Vérifications côté Tenant
        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        var reloadedInv1 = await new GetInvoiceByIdQueryHandler(fixture.DbContext)
            .Handle(new GetInvoiceByIdQuery(invFriendly.Id), CancellationToken.None);
        Assert.Equal(InvoiceStatus.Overdue, reloadedInv1.Status);

        var reloadedQuote = await new GetQuoteByIdQueryHandler(fixture.DbContext)
            .Handle(new GetQuoteByIdQuery(quote.Id), CancellationToken.None);
        Assert.Equal(QuoteStatus.Expired, reloadedQuote.Status);

        var reminders = await new GetRemindersQueryHandler(fixture.DbContext)
            .Handle(new GetRemindersQuery(), CancellationToken.None);
        Assert.Equal(2, reminders.TotalCount);
        Assert.Contains(reminders.Items, r => r.InvoiceId == invFriendly.Id && r.Level == ReminderLevel.Friendly);
        Assert.Contains(reminders.Items, r => r.InvoiceId == invFinal.Id && r.Level == ReminderLevel.FinalNotice);

        // Édition puis envoi d'un brouillon de relance (vérifie la pièce jointe PDF)
        var targetReminder = reminders.Items.First(r => r.InvoiceId == invFriendly.Id);
        var updated = await new UpdateReminderCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new UpdateReminderCommand(targetReminder.Id, "Objet personnalisé", "Merci de régler la facture."),
                CancellationToken.None);
        Assert.Equal("Objet personnalisé", updated.Subject);

        var sent = await new SendReminderCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.PdfGenerator, fixture.EmailService, fixture.Clock, fixture.AuditService)
            .Handle(new SendReminderCommand(targetReminder.Id), CancellationToken.None);

        Assert.Equal(ReminderStatus.Sent, sent.Status);
        Assert.NotNull(sent.SentAt);
        Assert.Single(fixture.EmailService.SentMessages);
        Assert.Single(fixture.EmailService.SentMessages[0].Attachments!);

        // Impossible de régénérer ou renvoyer le même palier déjà envoyé
        await Assert.ThrowsAsync<ConflictException>(() =>
            new GenerateReminderCommandHandler(
                    fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                    fixture.AiService, fixture.EmailService, fixture.Clock, fixture.AuditService)
                .Handle(new GenerateReminderCommand(invFriendly.Id, ReminderLevel.Friendly), CancellationToken.None));
    }

    [Fact]
    public async Task RunOverdueScanCommand_ShouldStrictlyScopeScanToCurrentTenant()
    {
        using var fixture = new FacturioTestFixture();
        fixture.Clock.UtcNow = new DateTimeOffset(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);

        var register = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenantA = await register.Handle(new RegisterTenantCommand("Alpha", "a@scan.tn", "Password123", "A", "A"), CancellationToken.None);
        var tenantB = await register.Handle(new RegisterTenantCommand("Beta", "b@scan.tn", "Password123", "B", "B"), CancellationToken.None);

        var createClient = new CreateClientCommandHandler(fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var createInvoice = new CreateInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);

        // Tenant A a une facture échue
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var clientA = await createClient.Handle(new CreateClientCommand("Client A", "ca@test.tn"), CancellationToken.None);
        var invA = await createInvoice.Handle(
            new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 11, 1), new DateOnly(2026, 12, 1), null, 0m, null, true,
                [new DocumentLineInput(null, "Service A", 1m, 100m, 19m)]),
            CancellationToken.None);

        // Tenant B lance son propre scan -> NE DOIT PAS toucher la facture de Tenant A !
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);
        var scanB = await new RunOverdueScanCommandHandler(fixture.CurrentUser, fixture.OverdueScanner)
            .Handle(new RunOverdueScanCommand(), CancellationToken.None);
        Assert.Equal(0, scanB.InvoicesMarkedOverdue);
        Assert.Equal(0, scanB.RemindersDrafted);

        // Facture de Tenant A toujours en Issued tant que Tenant A (ou le job global) n'a pas scanné
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var invAState = await new GetInvoiceByIdQueryHandler(fixture.DbContext)
            .Handle(new GetInvoiceByIdQuery(invA.Id), CancellationToken.None);
        Assert.Equal(InvoiceStatus.Issued, invAState.Status);

        // Tenant A lance son propre scan -> détecte sa facture échue + génère le brouillon Formal (19j)
        var scanA = await new RunOverdueScanCommandHandler(fixture.CurrentUser, fixture.OverdueScanner)
            .Handle(new RunOverdueScanCommand(), CancellationToken.None);
        Assert.Equal(1, scanA.InvoicesMarkedOverdue);
        Assert.Equal(1, scanA.RemindersDrafted);
    }
}
