using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.CatalogItems.Commands.CreateCatalogItem;
using Facturio.Application.Features.CatalogItems.Commands.UpdateCatalogItem;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Invoices.Commands.CancelInvoice;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Invoices.Commands.IssueInvoice;
using Facturio.Application.Features.Invoices.Commands.UpdateInvoice;
using Facturio.Application.Features.Invoices.Queries.GetInvoiceById;
using Facturio.Application.Features.Invoices.Queries.GetInvoices;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Features.Payments.Queries.GetPayments;
using Facturio.Application.Features.Quotes.Commands.AcceptQuote;
using Facturio.Application.Features.Quotes.Commands.ConvertQuoteToInvoice;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Commands.SendQuote;
using Facturio.Application.Features.Quotes.Queries.GetQuoteById;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Facturio.Application.Tests.Invoicing;

public sealed class InvoicingWorkflowAndIsolationTests
{
    [Fact]
    public async Task FullInvoicingLifecycle_SnapshotConversionSequentialNumberingAndPayments_ShouldSucceed()
    {
        using var fixture = new FacturioTestFixture();

        var registerHandler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenant = await registerHandler.Handle(
            new RegisterTenantCommand(
                CompanyName: "Atlas Tech",
                Email: "admin@atlastech.tn",
                Password: "Password123",
                FirstName: "Baha",
                LastName: "Manai",
                DefaultCurrency: "TND",
                DefaultVatRate: 19m,
                StampDutyAmount: 1.000m),
            CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        // 1. Créer un client et un article catalogue
        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client Horizon", "compta@horizon.tn"), CancellationToken.None);

        var catalogItem = await new CreateCatalogItemCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateCatalogItemCommand("Développement API", 500m, 19m, "DEV-API", "Forfait jour", "Jour"),
                CancellationToken.None);

        // 2. Créer un devis utilisant le catalogue + une ligne libre
        var createQuote = new CreateQuoteCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.Clock, fixture.AuditService);

        var quote = await createQuote.Handle(
            new CreateQuoteCommand(
                client.Id,
                new DateOnly(2026, 12, 5),
                new DateOnly(2027, 1, 5),
                null,
                "Devis phase 1",
                null,
                [
                    new DocumentLineInput(catalogItem.Id, null, 2m, null, null, DiscountRate: 10m),
                    new DocumentLineInput(null, "Formation équipe", 1m, 400m, 7m)
                ]),
            CancellationToken.None);

        Assert.Equal("DEV-2026-0001", quote.QuoteNumber);
        Assert.Equal(1300m, quote.SubtotalAmount);
        Assert.Equal(199m, quote.VatAmount);
        Assert.Equal(1499m, quote.TotalAmount);

        // 3. Modifier le prix dans le catalogue -> le devis existant doit conserver son snapshot (500m)
        await new UpdateCatalogItemCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new UpdateCatalogItemCommand(catalogItem.Id, "Développement API", 999m, 19m, "DEV-API", null, "Jour", true),
                CancellationToken.None);

        var reloadedQuote = await new GetQuoteByIdQueryHandler(fixture.DbContext)
            .Handle(new GetQuoteByIdQuery(quote.Id), CancellationToken.None);
        Assert.Equal(500m, reloadedQuote.Items[0].UnitPrice);

        // 4. Envoyer -> Accepter -> Convertir en Facture brouillon
        var sent = await new SendQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.PublicTokenGenerator, fixture.Clock, fixture.PdfGenerator,
                fixture.EmailService, fixture.AuditService, NullLogger<SendQuoteCommandHandler>.Instance)
            .Handle(new SendQuoteCommand(quote.Id), CancellationToken.None);
        Assert.Equal(QuoteStatus.Sent, sent.Status);
        Assert.False(string.IsNullOrWhiteSpace(sent.PublicToken));
        Assert.Single(fixture.EmailService.SentMessages);
        Assert.Single(fixture.EmailService.SentMessages[0].Attachments!);

        var accepted = await new AcceptQuoteCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService)
            .Handle(new AcceptQuoteCommand(quote.Id, "DG Horizon"), CancellationToken.None);
        Assert.Equal(QuoteStatus.Accepted, accepted.Status);

        var convertHandler = new ConvertQuoteToInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);

        var draftInvoice = await convertHandler.Handle(
            new ConvertQuoteToInvoiceCommand(quote.Id, IssueImmediately: false),
            CancellationToken.None);

        Assert.Equal(InvoiceStatus.Draft, draftInvoice.Status);
        Assert.StartsWith("DRAFT-", draftInvoice.InvoiceNumber);
        Assert.Equal(1500m, draftInvoice.TotalAmount); // 1499 + 1.000 timbre fiscal du tenant
        Assert.Equal(2, draftInvoice.Items.Count);

        // Double conversion bloquée
        await Assert.ThrowsAsync<ConflictException>(() =>
            convertHandler.Handle(new ConvertQuoteToInvoiceCommand(quote.Id), CancellationToken.None));

        // 5. Émettre la facture -> obtient FAC-2026-0001 et se verrouille
        var issueHandler = new IssueInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);

        var issued1 = await issueHandler.Handle(new IssueInvoiceCommand(draftInvoice.Id), CancellationToken.None);
        Assert.Equal("FAC-2026-0001", issued1.InvoiceNumber);
        Assert.Equal(InvoiceStatus.Issued, issued1.Status);
        Assert.True(issued1.IsLocked);

        // Modification après verrouillage -> 409 Conflict
        var updateInvoiceHandler = new UpdateInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);

        await Assert.ThrowsAsync<ConflictException>(() =>
            updateInvoiceHandler.Handle(
                new UpdateInvoiceCommand(
                    issued1.Id, client.Id, issued1.IssueDate, issued1.DueDate, "TND", 1m, "Tamper",
                    [new DocumentLineInput(null, "Hack", 1m, 1m, 0m)]),
                CancellationToken.None));

        // 6. Créer et émettre immédiatement une 2e facture -> FAC-2026-0002
        var issued2 = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(
                    client.Id, new DateOnly(2026, 12, 5), null, null, 0m, null, true,
                    [new DocumentLineInput(null, "Hébergement annuel", 1m, 300m, 19m)]),
                CancellationToken.None);

        Assert.Equal("FAC-2026-0002", issued2.InvoiceNumber);

        // 7. Paiements partiels et totaux sur FAC-2026-0001 (1500.000 TND)
        var paymentHandler = new RecordPaymentCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService);

        await paymentHandler.Handle(
            new RecordPaymentCommand(issued1.Id, 600m, new DateOnly(2026, 12, 6), PaymentMethod.BankTransfer, "VIR-101"),
            CancellationToken.None);

        var afterPartial = await new GetInvoiceByIdQueryHandler(fixture.DbContext)
            .Handle(new GetInvoiceByIdQuery(issued1.Id), CancellationToken.None);
        Assert.Equal(InvoiceStatus.PartiallyPaid, afterPartial.Status);
        Assert.Equal(600m, afterPartial.AmountPaid);
        Assert.Equal(900m, afterPartial.RemainingAmount);

        // Annulation interdite après paiement partiel
        var cancelHandler = new CancelInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        await Assert.ThrowsAsync<ConflictException>(() =>
            cancelHandler.Handle(new CancelInvoiceCommand(issued1.Id), CancellationToken.None));

        // Surpaiement refusé
        await Assert.ThrowsAsync<DomainException>(() =>
            paymentHandler.Handle(
                new RecordPaymentCommand(issued1.Id, 901m, new DateOnly(2026, 12, 7), PaymentMethod.Cash),
                CancellationToken.None));

        // Paiement du solde exact
        await paymentHandler.Handle(
            new RecordPaymentCommand(issued1.Id, 900m, new DateOnly(2026, 12, 8), PaymentMethod.Check, "CHQ-202"),
            CancellationToken.None);

        var afterFull = await new GetInvoiceByIdQueryHandler(fixture.DbContext)
            .Handle(new GetInvoiceByIdQuery(issued1.Id), CancellationToken.None);
        Assert.Equal(InvoiceStatus.Paid, afterFull.Status);
        Assert.Equal(1500m, afterFull.AmountPaid);
        Assert.Equal(0m, afterFull.RemainingAmount);
        Assert.Equal(2, afterFull.Payments.Count);
    }

    [Fact]
    public async Task MultiTenantIsolation_ShouldIsolateQuotesInvoicesPaymentsAndSequencesPerTenant()
    {
        using var fixture = new FacturioTestFixture();

        var register = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenantA = await register.Handle(
            new RegisterTenantCommand("Agence Alpha", "alpha@test.tn", "Password123", "A", "A"),
            CancellationToken.None);
        var tenantB = await register.Handle(
            new RegisterTenantCommand("Agence Beta", "beta@test.tn", "Password123", "B", "B"),
            CancellationToken.None);

        var createClient = new CreateClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var createInvoice = new CreateInvoiceCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService);
        var recordPayment = new RecordPaymentCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService);

        // Tenant A crée un client + une facture émise (FAC-2026-0001) + un paiement
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var clientA = await createClient.Handle(new CreateClientCommand("Client A", "a@client.tn"), CancellationToken.None);
        var invoiceA = await createInvoice.Handle(
            new CreateInvoiceCommand(clientA.Id, new DateOnly(2026, 12, 5), null, null, 0m, null, true,
                [new DocumentLineInput(null, "Service A", 1m, 100m, 19m)]),
            CancellationToken.None);
        await recordPayment.Handle(
            new RecordPaymentCommand(invoiceA.Id, 50m, new DateOnly(2026, 12, 5), PaymentMethod.Cash),
            CancellationToken.None);

        Assert.Equal("FAC-2026-0001", invoiceA.InvoiceNumber);

        // Tenant B se connecte : ne voit rien de A et dispose de sa propre séquence FAC-2026-0001
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);

        var invoicesForB = await new GetInvoicesQueryHandler(fixture.DbContext, fixture.Clock)
            .Handle(new GetInvoicesQuery(), CancellationToken.None);
        Assert.Equal(0, invoicesForB.TotalCount);

        var paymentsForB = await new GetPaymentsQueryHandler(fixture.DbContext)
            .Handle(new GetPaymentsQuery(), CancellationToken.None);
        Assert.Equal(0, paymentsForB.TotalCount);

        // Tenant B ne peut pas lire ni payer la facture de A
        await Assert.ThrowsAsync<NotFoundException>(() =>
            new GetInvoiceByIdQueryHandler(fixture.DbContext)
                .Handle(new GetInvoiceByIdQuery(invoiceA.Id), CancellationToken.None));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            recordPayment.Handle(
                new RecordPaymentCommand(invoiceA.Id, 10m, new DateOnly(2026, 12, 5), PaymentMethod.Cash),
                CancellationToken.None));

        // Tenant B crée sa propre facture -> démarre aussi à FAC-2026-0001 (séquence isolée)
        var clientB = await createClient.Handle(new CreateClientCommand("Client B", "b@client.tn"), CancellationToken.None);
        var invoiceB = await createInvoice.Handle(
            new CreateInvoiceCommand(clientB.Id, new DateOnly(2026, 12, 5), null, null, 0m, null, true,
                [new DocumentLineInput(null, "Service B", 1m, 200m, 19m)]),
            CancellationToken.None);

        Assert.Equal("FAC-2026-0001", invoiceB.InvoiceNumber);
    }
}
