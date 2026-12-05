using Facturio.Domain.Common;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Domain.Tests;

public sealed class InvoicingDomainTests
{
    [Fact]
    public void FinancialCalculator_ShouldComputeDiscountMultiRateVatAndThreeDecimalRounding()
    {
        // 3 * 333.333 = 999.999 ; remise 10% = 100.000 ; HT = 899.999 ; TVA 19% = 171.000 ; TTC = 1070.999
        var line = FinancialCalculator.CalculateLine(3m, 333.333m, 10m, 19m);

        Assert.Equal(999.999m, line.GrossAmount);
        Assert.Equal(100.000m, line.DiscountAmount);
        Assert.Equal(899.999m, line.SubtotalAmount);
        Assert.Equal(171.000m, line.VatAmount);
        Assert.Equal(1070.999m, line.TotalAmount);
    }

    [Fact]
    public void Quote_LifecycleAndMultiRateVatTotals_ShouldBeEnforced()
    {
        var tenantId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var issueDate = new DateOnly(2026, 12, 5);
        var now = new DateTimeOffset(2026, 12, 5, 10, 0, 0, TimeSpan.Zero);

        var quote = Quote.Create(tenantId, clientId, "DEV-2026-0001", issueDate, issueDate.AddDays(30), "TND");

        quote.ReplaceItems([
            QuoteItem.Create(tenantId, quote.Id, 1, "Développement .NET", 2m, 500m, 19m, discountRate: 10m),
            QuoteItem.Create(tenantId, quote.Id, 2, "Formation", 1m, 400m, 7m, discountRate: 0m)
        ]);

        // Ligne 1 : 1000 - 10% = 900 HT, TVA 19% = 171 -> 1071
        // Ligne 2 : 400 HT, TVA 7% = 28 -> 428
        Assert.Equal(1300m, quote.SubtotalAmount);
        Assert.Equal(100m, quote.DiscountAmount);
        Assert.Equal(199m, quote.VatAmount);
        Assert.Equal(1499m, quote.TotalAmount);

        // Ne peut pas être accepté tant qu'il est en brouillon
        Assert.Throws<ConflictException>(() => quote.Accept("Client", now));

        quote.MarkAsSent("tok-123", now.AddDays(30));
        Assert.Equal(QuoteStatus.Sent, quote.Status);

        // Plus modifiable une fois envoyé
        Assert.Throws<ConflictException>(() => quote.ReplaceItems([
            QuoteItem.Create(tenantId, quote.Id, 1, "Hack", 1m, 1m, 0m)
        ]));

        quote.Accept("Directeur Client", now);
        Assert.Equal(QuoteStatus.Accepted, quote.Status);

        var invoiceId = Guid.NewGuid();
        quote.MarkAsConverted(invoiceId);
        Assert.Equal(QuoteStatus.Converted, quote.Status);
        Assert.Equal(invoiceId, quote.ConvertedInvoiceId);

        // Interdit une seconde conversion
        Assert.Throws<ConflictException>(() => quote.MarkAsConverted(Guid.NewGuid()));
    }

    [Fact]
    public void Invoice_IssueLockingPaymentsAndCancelGuards_ShouldWorkCorrectly()
    {
        var tenantId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var issueDate = new DateOnly(2026, 12, 5);
        var now = new DateTimeOffset(2026, 12, 5, 11, 0, 0, TimeSpan.Zero);

        var invoice = Invoice.CreateDraft(tenantId, clientId, issueDate, issueDate.AddDays(30), "TND", stampDutyAmount: 1.000m);
        invoice.ReplaceItems([
            InvoiceItem.Create(tenantId, invoice.Id, 1, "Audit Architecture", 1m, 1000m, 19m)
        ]);

        // 1000 HT + 190 TVA + 1.000 timbre = 1191.000
        Assert.Equal(1191.000m, invoice.TotalAmount);
        Assert.Equal(1191.000m, invoice.RemainingAmount);
        Assert.False(invoice.IsLocked);

        // Paiement interdit en brouillon
        Assert.Throws<ConflictException>(() =>
            invoice.RecordPayment(100m, issueDate, PaymentMethod.BankTransfer, null, null, null, now));

        // Émission & verrouillage comptable
        invoice.Issue("FAC-2026-0001", "pub-inv-1", now);
        Assert.True(invoice.IsLocked);
        Assert.Equal(InvoiceStatus.Issued, invoice.Status);
        Assert.Equal("FAC-2026-0001", invoice.InvoiceNumber);

        // Immutabilité après émission
        Assert.Throws<ConflictException>(() =>
            invoice.UpdateDraft(clientId, issueDate, issueDate.AddDays(45), "TND", 0m, "Hack"));

        // Paiement partiel
        invoice.RecordPayment(500m, issueDate, PaymentMethod.BankTransfer, "VIR-01", null, null, now);
        Assert.Equal(InvoiceStatus.PartiallyPaid, invoice.Status);
        Assert.Equal(500m, invoice.AmountPaid);
        Assert.Equal(691m, invoice.RemainingAmount);

        // Surpaiement interdit
        Assert.Throws<DomainException>(() =>
            invoice.RecordPayment(700m, issueDate, PaymentMethod.Cash, null, null, null, now));

        // Annulation interdite dès qu'un paiement existe
        Assert.Throws<ConflictException>(() => invoice.Cancel());

        // Paiement du solde exact
        invoice.RecordPayment(691m, issueDate, PaymentMethod.Check, "CHQ-02", null, null, now);
        Assert.Equal(InvoiceStatus.Paid, invoice.Status);
        Assert.Equal(1191m, invoice.AmountPaid);
        Assert.Equal(0m, invoice.RemainingAmount);

        // Aucun paiement supplémentaire sur facture soldée
        Assert.Throws<ConflictException>(() =>
            invoice.RecordPayment(1m, issueDate, PaymentMethod.Cash, null, null, null, now));
    }

    [Fact]
    public void Invoice_MarkAsOverdue_AndCancelUnpaid_ShouldRespectRules()
    {
        var tenantId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var issueDate = new DateOnly(2026, 11, 1);
        var dueDate = new DateOnly(2026, 12, 1);
        var now = new DateTimeOffset(2026, 11, 1, 9, 0, 0, TimeSpan.Zero);

        var invoice = Invoice.CreateDraft(tenantId, clientId, issueDate, dueDate, "EUR");
        invoice.ReplaceItems([InvoiceItem.Create(tenantId, invoice.Id, 1, "Maintenance", 1m, 200m, 20m)]);
        invoice.Issue("FAC-2026-0002", "pub-inv-2", now);

        invoice.MarkAsOverdue(new DateOnly(2026, 12, 5));
        Assert.Equal(InvoiceStatus.Overdue, invoice.Status);

        // Annulation autorisée car AmountPaid == 0
        invoice.Cancel();
        Assert.Equal(InvoiceStatus.Cancelled, invoice.Status);
    }
}
