using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Facturio.Infrastructure.Persistence;

public static class DemoDataSeeder
{
    public const string AtlasAdminEmail = "admin@atlas-digital.tn";
    public const string AtlasStaffEmail = "staff@atlas-digital.tn";
    public const string NovaAdminEmail = "admin@nova-conseil.fr";
    public const string DemoPassword = "Facturio2026";

    public static async Task SeedAsync(
        FacturioDbContext dbContext,
        IPasswordHasher passwordHasher,
        IDateTimeProvider dateTimeProvider,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        var hasAtlas = await dbContext.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == AtlasAdminEmail, cancellationToken);

        if (!hasAtlas)
        {
            await SeedAtlasDigitalAsync(dbContext, passwordHasher, now, today, cancellationToken);
            logger.LogInformation("DemoDataSeeder : Tenant 'Atlas Digital SARL' (TND) initialisé.");
        }

        var hasNova = await dbContext.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == NovaAdminEmail, cancellationToken);

        if (!hasNova)
        {
            await SeedNovaConseilAsync(dbContext, passwordHasher, now, today, cancellationToken);
            logger.LogInformation("DemoDataSeeder : Tenant 'Nova Conseil SAS' (EUR) initialisé.");
        }
    }

    private static async Task SeedAtlasDigitalAsync(
        FacturioDbContext dbContext,
        IPasswordHasher passwordHasher,
        DateTimeOffset now,
        DateOnly today,
        CancellationToken cancellationToken)
    {
        var year = today.Year;

        var tenant = Tenant.Create(
            name: "Atlas Digital SARL",
            email: "contact@atlas-digital.tn",
            defaultCurrency: "TND",
            defaultVatRate: 19m,
            quotePrefix: "DEV",
            invoicePrefix: "FAC",
            defaultPaymentTermsDays: 30,
            stampDutyAmount: 1.000m,
            taxId: "1458923/A/M/000",
            legalName: "Atlas Digital Engineering SARL");

        tenant.UpdateProfile(
            name: tenant.Name,
            legalName: tenant.LegalName,
            taxId: tenant.TaxId,
            email: tenant.Email,
            phone: "+216 71 845 200",
            address: "Immeuble Les Berges du Lac 2",
            city: "Tunis",
            country: "Tunisie",
            defaultCurrency: "TND",
            defaultVatRate: 19m,
            quotePrefix: "DEV",
            invoicePrefix: "FAC",
            defaultPaymentTermsDays: 30,
            stampDutyAmount: 1.000m,
            bankDetails: "BIAT Agence Lac 2 — RIB : 08 015 0004521896321 47",
            legalFooterNote: "Atlas Digital SARL au capital de 50 000 TND · RNE B0145892021 · Tunis, Tunisie");

        var admin = User.Create(
            tenant.Id,
            "Youssef",
            "Mansouri",
            AtlasAdminEmail,
            passwordHasher.Hash(DemoPassword),
            UserRole.TenantAdmin);

        var staff = User.Create(
            tenant.Id,
            "Ines",
            "Khelifi",
            AtlasStaffEmail,
            passwordHasher.Hash(DemoPassword),
            UserRole.Staff);

        var client1 = Client.Create(
            tenant.Id,
            "Carthage Tech SARL",
            "finance@carthagetech.tn",
            contactName: "Amine Ben Salem",
            phone: "+216 71 902 110",
            address: "12 Rue de l'Innovation, Technopole El Ghazala",
            city: "Ariana",
            country: "Tunisie",
            taxNumber: "1122334/B/M/000",
            defaultPaymentTermsDays: 30,
            notes: "Client grand compte — facturation fin de mois.");

        var client2 = Client.Create(
            tenant.Id,
            "Méditerranée Logistics SA",
            "comptabilite@medlogistics.tn",
            contactName: "Sonia Trabelsi",
            phone: "+216 71 445 890",
            address: "Zone Portuaire Radès, Avenue de la République",
            city: "Ben Arous",
            country: "Tunisie",
            taxNumber: "1654321/C/M/000",
            defaultPaymentTermsDays: 15,
            notes: "Règlement par virement sous 15 jours.");

        var client3 = Client.Create(
            tenant.Id,
            "Sfax AgriExport SARL",
            "direction@sfax-agriexport.tn",
            contactName: "Mehdi Chaabane",
            phone: "+216 74 210 340",
            address: "Route de Gabès Km 4",
            city: "Sfax",
            country: "Tunisie",
            taxNumber: "1889900/D/M/000",
            defaultPaymentTermsDays: 30);

        var catDev = CatalogItem.Create(
            tenant.Id,
            "Développement Full-Stack (.NET / Angular)",
            unitPrice: 650.000m,
            defaultVatRate: 19m,
            code: "DEV-DAY",
            description: "Journée d'ingénierie logicielle senior full-stack.",
            unit: "jour");

        var catAudit = CatalogItem.Create(
            tenant.Id,
            "Audit Architecture & Sécurité Cloud",
            unitPrice: 1800.000m,
            defaultVatRate: 19m,
            code: "AUD-SEC",
            description: "Revue de sécurité OWASP, isolation multi-tenant et plan d'optimisation.",
            unit: "forfait");

        var catMaint = CatalogItem.Create(
            tenant.Id,
            "Maintenance Applicative & Support SLA",
            unitPrice: 450.000m,
            defaultVatRate: 19m,
            code: "MNT-MOIS",
            description: "Forfait mensuel de support, monitoring et mises à jour correctives.",
            unit: "mois");

        var catTraining = CatalogItem.Create(
            tenant.Id,
            "Formation Équipe Tech (.NET 10 & Clean Architecture)",
            unitPrice: 900.000m,
            defaultVatRate: 7m,
            code: "FORM-NET",
            description: "Atelier pratique sur site ou à distance (TVA réduite formation 7%).",
            unit: "jour");

        // Sequences aligned with seeded numbers
        var quoteSeq = DocumentSequence.Create(tenant.Id, DocumentType.Quote, year);
        quoteSeq.NextNumber(); // 1
        quoteSeq.NextNumber(); // 2

        var invoiceSeq = DocumentSequence.Create(tenant.Id, DocumentType.Invoice, year);
        invoiceSeq.NextNumber(); // 1
        invoiceSeq.NextNumber(); // 2
        invoiceSeq.NextNumber(); // 3

        // Quote 1: Converted into Invoice 1
        var quote1 = Quote.Create(
            tenant.Id,
            client1.Id,
            $"DEV-{year}-0001",
            today.AddDays(-55),
            today.AddDays(-25),
            "TND",
            notes: "Refonte du portail B2B et API de gestion.",
            termsAndConditions: "Acompte 50% à la signature, solde à la livraison.");

        quote1.ReplaceItems([
            QuoteItem.Create(tenant.Id, quote1.Id, 1, catDev.Name, 8m, catDev.UnitPrice, catDev.DefaultVatRate, 5m, catDev.Unit, catDev.Id),
            QuoteItem.Create(tenant.Id, quote1.Id, 2, catAudit.Name, 1m, catAudit.UnitPrice, catAudit.DefaultVatRate, 0m, catAudit.Unit, catAudit.Id)
        ]);
        quote1.MarkAsSent("demo-atlas-quote-0001", now.AddDays(30));
        quote1.Accept("Amine Ben Salem", now.AddDays(-48));

        // Invoice 1 (Paid) — from Quote 1
        var inv1 = Invoice.CreateFromQuote(
            quote1,
            issueDate: today.AddDays(-45),
            dueDate: today.AddDays(-15),
            stampDutyAmount: tenant.StampDutyAmount,
            notes: "Facture issue du devis accepté DEV-0001.");
        inv1.Issue($"FAC-{year}-0001", "demo-atlas-invoice-0001", now.AddDays(-45));
        quote1.MarkAsConverted(inv1.Id);
        inv1.RecordPayment(
            inv1.TotalAmount,
            today.AddDays(-28),
            PaymentMethod.BankTransfer,
            "VIR-BIAT-2026-0142",
            "Règlement intégral reçu.",
            admin.Id,
            now.AddDays(-28));

        // Quote 2 (Sent — ready for live Public Portal & SignalR demo!)
        var quote2 = Quote.Create(
            tenant.Id,
            client2.Id,
            $"DEV-{year}-0002",
            today.AddDays(-3),
            today.AddDays(27),
            "TND",
            notes: "Proposition d'accompagnement Cloud & formation équipes.",
            termsAndConditions: "Validité 30 jours. Paiement à 15 jours fin de mois.");

        quote2.ReplaceItems([
            QuoteItem.Create(tenant.Id, quote2.Id, 1, catAudit.Name, 1m, catAudit.UnitPrice, catAudit.DefaultVatRate, 0m, catAudit.Unit, catAudit.Id),
            QuoteItem.Create(tenant.Id, quote2.Id, 2, catTraining.Name, 2m, catTraining.UnitPrice, catTraining.DefaultVatRate, 0m, catTraining.Unit, catTraining.Id)
        ]);
        quote2.MarkAsSent("demo-atlas-quote-0002", now.AddDays(27));

        // Invoice 2 (Partially Paid — current month)
        var inv2 = Invoice.CreateDraft(
            tenant.Id,
            client1.Id,
            issueDate: today.AddDays(-10),
            dueDate: today.AddDays(20),
            currency: "TND",
            stampDutyAmount: tenant.StampDutyAmount,
            notes: "Développement Sprint Q2 et forfait maintenance.");
        inv2.ReplaceItems([
            InvoiceItem.Create(tenant.Id, inv2.Id, 1, catDev.Name, 5m, catDev.UnitPrice, catDev.DefaultVatRate, 0m, catDev.Unit, catDev.Id),
            InvoiceItem.Create(tenant.Id, inv2.Id, 2, catMaint.Name, 2m, catMaint.UnitPrice, catMaint.DefaultVatRate, 0m, catMaint.Unit, catMaint.Id)
        ]);
        inv2.Issue($"FAC-{year}-0002", "demo-atlas-invoice-0002", now.AddDays(-10));
        inv2.RecordPayment(
            2000.000m,
            today.AddDays(-4),
            PaymentMethod.BankTransfer,
            "VIR-BIAT-2026-0398",
            "Acompte initial viré.",
            admin.Id,
            now.AddDays(-4));

        // Invoice 3 (Overdue 18 days — triggers Reminder Formal draft!)
        var inv3 = Invoice.CreateDraft(
            tenant.Id,
            client3.Id,
            issueDate: today.AddDays(-48),
            dueDate: today.AddDays(-18),
            currency: "TND",
            stampDutyAmount: tenant.StampDutyAmount,
            notes: "Intégration ERP & formation équipe.");
        inv3.ReplaceItems([
            InvoiceItem.Create(tenant.Id, inv3.Id, 1, catDev.Name, 4m, catDev.UnitPrice, catDev.DefaultVatRate, 0m, catDev.Unit, catDev.Id),
            InvoiceItem.Create(tenant.Id, inv3.Id, 2, catTraining.Name, 1m, catTraining.UnitPrice, catTraining.DefaultVatRate, 0m, catTraining.Unit, catTraining.Id)
        ]);
        inv3.Issue($"FAC-{year}-0003", "demo-atlas-invoice-0003", now.AddDays(-48));
        inv3.MarkAsOverdue(today);

        var reminder3 = Reminder.CreateDraft(
            tenantId: tenant.Id,
            invoiceId: inv3.Id,
            level: ReminderLevel.Formal,
            daysOverdue: 18,
            recipientEmail: client3.Email,
            subject: $"Relance formelle — Facture {inv3.InvoiceNumber} échue depuis 18 jours",
            generatedContent:
                $"Bonjour {client3.ContactName},\n\n" +
                $"Sauf erreur ou omission de notre part, la facture {inv3.InvoiceNumber} d'un montant de {inv3.RemainingAmount:N3} TND, " +
                $"arrivée à échéance le {inv3.DueDate:dd/MM/yyyy} (soit 18 jours de retard), demeure impayée à ce jour.\n\n" +
                $"Nous vous prions de bien vouloir procéder à son règlement sous 5 jours ouvrés par virement bancaire ({tenant.BankDetails}).\n" +
                $"Vous trouverez le duplicata PDF de la facture en pièce jointe.\n\n" +
                $"Cordialement,\nService Facturation — {tenant.Name}",
            isAiGenerated: false);

        var audit1 = AuditLog.Create(tenant.Id, admin.Id, "TenantSeeded", "Tenant", tenant.Id, "{\"company\":\"Atlas Digital SARL\"}", now.AddDays(-55));
        var audit2 = AuditLog.Create(tenant.Id, admin.Id, "InvoiceIssued", "Invoice", inv1.Id, $"{{\"invoiceNumber\":\"{inv1.InvoiceNumber}\"}}", now.AddDays(-45));
        var audit3 = AuditLog.Create(tenant.Id, admin.Id, "PaymentRecorded", "Payment", inv2.Id, "{\"amount\":2000.000,\"method\":\"BankTransfer\"}", now.AddDays(-4));

        dbContext.Tenants.Add(tenant);
        dbContext.Users.AddRange(admin, staff);
        dbContext.Clients.AddRange(client1, client2, client3);
        dbContext.CatalogItems.AddRange(catDev, catAudit, catMaint, catTraining);
        dbContext.DocumentSequences.AddRange(quoteSeq, invoiceSeq);
        dbContext.Quotes.AddRange(quote1, quote2);
        dbContext.Invoices.AddRange(inv1, inv2, inv3);
        dbContext.Reminders.Add(reminder3);
        dbContext.AuditLogs.AddRange(audit1, audit2, audit3);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedNovaConseilAsync(
        FacturioDbContext dbContext,
        IPasswordHasher passwordHasher,
        DateTimeOffset now,
        DateOnly today,
        CancellationToken cancellationToken)
    {
        var year = today.Year;

        var tenant = Tenant.Create(
            name: "Nova Conseil SAS",
            email: "contact@nova-conseil.fr",
            defaultCurrency: "EUR",
            defaultVatRate: 20m,
            quotePrefix: "DEV",
            invoicePrefix: "FAC",
            defaultPaymentTermsDays: 30,
            stampDutyAmount: 0m,
            taxId: "FR82 894512360",
            legalName: "Nova Conseil & Stratégie SAS");

        tenant.UpdateProfile(
            name: tenant.Name,
            legalName: tenant.LegalName,
            taxId: tenant.TaxId,
            email: tenant.Email,
            phone: "+33 1 42 68 55 10",
            address: "24 Rue du Faubourg Saint-Honoré",
            city: "Paris",
            country: "France",
            defaultCurrency: "EUR",
            defaultVatRate: 20m,
            quotePrefix: "DEV",
            invoicePrefix: "FAC",
            defaultPaymentTermsDays: 30,
            stampDutyAmount: 0m,
            bankDetails: "BNP Paribas — IBAN : FR76 3000 4028 3700 0101 2345 678",
            legalFooterNote: "Nova Conseil SAS au capital de 25 000 € · RCS Paris 894 512 360");

        var admin = User.Create(
            tenant.Id,
            "Claire",
            "Moreau",
            NovaAdminEmail,
            passwordHasher.Hash(DemoPassword),
            UserRole.TenantAdmin);

        var client1 = Client.Create(
            tenant.Id,
            "Hexagone Retail SAS",
            "achats@hexagone-retail.fr",
            contactName: "Julien Lefèvre",
            phone: "+33 1 55 30 12 40",
            address: "88 Avenue des Champs-Élysées",
            city: "Paris",
            country: "France",
            taxNumber: "FR45 512345678",
            defaultPaymentTermsDays: 30);

        var client2 = Client.Create(
            tenant.Id,
            "Lyon Biotech SA",
            "finance@lyon-biotech.fr",
            contactName: "Sophie Laurent",
            phone: "+33 4 72 18 90 22",
            address: "15 Rue Garibaldi",
            city: "Lyon",
            country: "France",
            taxNumber: "FR19 601234567",
            defaultPaymentTermsDays: 45);

        var catConsult = CatalogItem.Create(
            tenant.Id,
            "Conseil Transformation Digitale",
            unitPrice: 950.00m,
            defaultVatRate: 20m,
            code: "CONS-DAY",
            description: "Accompagnement stratégique et cadrage SI.",
            unit: "jour");

        var catWorkshop = CatalogItem.Create(
            tenant.Id,
            "Atelier Architecture SaaS Multi-Tenant",
            unitPrice: 1400.00m,
            defaultVatRate: 20m,
            code: "WORKSHOP",
            description: "Workshop d'une journée avec livrable d'architecture.",
            unit: "forfait");

        var quoteSeq = DocumentSequence.Create(tenant.Id, DocumentType.Quote, year);
        quoteSeq.NextNumber(); // 1

        var invoiceSeq = DocumentSequence.Create(tenant.Id, DocumentType.Invoice, year);
        invoiceSeq.NextNumber(); // 1

        var quote1 = Quote.Create(
            tenant.Id,
            client2.Id,
            $"DEV-{year}-0001",
            today.AddDays(-2),
            today.AddDays(28),
            "EUR",
            notes: "Mission de cadrage SI Q3.",
            termsAndConditions: "Règlement à 45 jours fin de mois.");
        quote1.ReplaceItems([
            QuoteItem.Create(tenant.Id, quote1.Id, 1, catConsult.Name, 3m, catConsult.UnitPrice, catConsult.DefaultVatRate, 0m, catConsult.Unit, catConsult.Id),
            QuoteItem.Create(tenant.Id, quote1.Id, 2, catWorkshop.Name, 1m, catWorkshop.UnitPrice, catWorkshop.DefaultVatRate, 0m, catWorkshop.Unit, catWorkshop.Id)
        ]);

        var inv1 = Invoice.CreateDraft(
            tenant.Id,
            client1.Id,
            issueDate: today.AddDays(-7),
            dueDate: today.AddDays(23),
            currency: "EUR",
            stampDutyAmount: 0m,
            notes: "Prestation conseil — Phase 1.");
        inv1.ReplaceItems([
            InvoiceItem.Create(tenant.Id, inv1.Id, 1, catConsult.Name, 4m, catConsult.UnitPrice, catConsult.DefaultVatRate, 0m, catConsult.Unit, catConsult.Id)
        ]);
        inv1.Issue($"FAC-{year}-0001", "demo-nova-invoice-0001", now.AddDays(-7));

        var audit1 = AuditLog.Create(tenant.Id, admin.Id, "TenantSeeded", "Tenant", tenant.Id, "{\"company\":\"Nova Conseil SAS\"}", now.AddDays(-10));

        dbContext.Tenants.Add(tenant);
        dbContext.Users.Add(admin);
        dbContext.Clients.AddRange(client1, client2);
        dbContext.CatalogItems.AddRange(catConsult, catWorkshop);
        dbContext.DocumentSequences.AddRange(quoteSeq, invoiceSeq);
        dbContext.Quotes.Add(quote1);
        dbContext.Invoices.Add(inv1);
        dbContext.AuditLogs.Add(audit1);

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
