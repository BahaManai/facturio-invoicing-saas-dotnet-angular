using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Invoice : AuditableEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid ClientId { get; private set; }
    public Guid? SourceQuoteId { get; private set; }
    public string InvoiceNumber { get; private set; } = string.Empty;
    public InvoiceStatus Status { get; private set; } = InvoiceStatus.Draft;
    public DateOnly IssueDate { get; private set; }
    public DateOnly DueDate { get; private set; }
    public string Currency { get; private set; } = "TND";
    public decimal SubtotalAmount { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal VatAmount { get; private set; }
    public decimal StampDutyAmount { get; private set; }
    public decimal TotalAmount { get; private set; }
    public decimal AmountPaid { get; private set; }
    public string? Notes { get; private set; }
    public string? PublicToken { get; private set; }
    public DateTimeOffset? LockedAt { get; private set; }
    public uint RowVersion { get; private set; }

    public decimal RemainingAmount => FinancialCalculator.RoundMoney(TotalAmount - AmountPaid);
    public bool IsLocked => LockedAt.HasValue || Status != InvoiceStatus.Draft;

    public Tenant Tenant { get; private set; } = null!;
    public Client Client { get; private set; } = null!;
    public Quote? SourceQuote { get; private set; }

    private readonly List<InvoiceItem> _items = [];
    public IReadOnlyCollection<InvoiceItem> Items => _items.AsReadOnly();

    private readonly List<Payment> _payments = [];
    public IReadOnlyCollection<Payment> Payments => _payments.AsReadOnly();

    private Invoice()
    {
    }

    public static Invoice CreateDraft(
        Guid tenantId,
        Guid clientId,
        DateOnly issueDate,
        DateOnly dueDate,
        string currency,
        decimal stampDutyAmount = 0m,
        string? notes = null,
        Guid? sourceQuoteId = null)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        ValidateHeader(clientId, issueDate, dueDate, currency, stampDutyAmount);

        var draftNumber = $"DRAFT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

        return new Invoice
        {
            TenantId = tenantId,
            ClientId = clientId,
            SourceQuoteId = sourceQuoteId,
            InvoiceNumber = draftNumber,
            Status = InvoiceStatus.Draft,
            IssueDate = issueDate,
            DueDate = dueDate,
            Currency = currency.Trim().ToUpperInvariant(),
            StampDutyAmount = FinancialCalculator.RoundMoney(stampDutyAmount),
            Notes = notes?.Trim()
        };
    }

    public static Invoice CreateFromQuote(
        Quote quote,
        DateOnly issueDate,
        DateOnly dueDate,
        decimal stampDutyAmount,
        string? notes = null)
    {
        if (quote.Status != QuoteStatus.Accepted)
            throw new ConflictException($"Seul un devis accepté peut être converti en facture (statut actuel : '{quote.Status}').");

        if (quote.Items.Count == 0)
            throw new DomainException("Impossible de convertir un devis sans ligne.");

        var invoice = CreateDraft(
            tenantId: quote.TenantId,
            clientId: quote.ClientId,
            issueDate: issueDate,
            dueDate: dueDate,
            currency: quote.Currency,
            stampDutyAmount: stampDutyAmount,
            notes: notes ?? quote.Notes,
            sourceQuoteId: quote.Id);

        var copiedItems = quote.Items
            .OrderBy(i => i.LineOrder)
            .Select(qi => InvoiceItem.Create(
                tenantId: quote.TenantId,
                invoiceId: invoice.Id,
                lineOrder: qi.LineOrder,
                description: qi.Description,
                quantity: qi.Quantity,
                unitPrice: qi.UnitPrice,
                vatRate: qi.VatRate,
                discountRate: qi.DiscountRate,
                unit: qi.Unit,
                catalogItemId: qi.CatalogItemId))
            .ToList();

        invoice.ReplaceItems(copiedItems);
        return invoice;
    }

    public void UpdateDraft(
        Guid clientId,
        DateOnly issueDate,
        DateOnly dueDate,
        string currency,
        decimal stampDutyAmount,
        string? notes)
    {
        EnsureEditable();
        ValidateHeader(clientId, issueDate, dueDate, currency, stampDutyAmount);

        ClientId = clientId;
        IssueDate = issueDate;
        DueDate = dueDate;
        Currency = currency.Trim().ToUpperInvariant();
        StampDutyAmount = FinancialCalculator.RoundMoney(stampDutyAmount);
        Notes = notes?.Trim();
        RecalculateTotals();
    }

    public void ReplaceItems(IEnumerable<InvoiceItem> items)
    {
        EnsureEditable();

        var itemList = items.ToList();
        if (itemList.Count == 0)
            throw new DomainException("Une facture doit contenir au moins une ligne.");

        _items.Clear();
        _items.AddRange(itemList);
        RecalculateTotals();
    }

    public void Issue(string officialInvoiceNumber, string publicToken, DateTimeOffset utcNow)
    {
        if (Status != InvoiceStatus.Draft)
            throw new ConflictException($"Seule une facture en brouillon peut être émise (statut actuel : '{Status}').");

        if (_items.Count == 0)
            throw new DomainException("Impossible d'émettre une facture sans ligne.");

        if (string.IsNullOrWhiteSpace(officialInvoiceNumber))
            throw new DomainException("Le numéro séquentiel officiel de facture est requis.");

        if (string.IsNullOrWhiteSpace(publicToken))
            throw new DomainException("Le jeton public est requis lors de l'émission d'une facture.");

        InvoiceNumber = officialInvoiceNumber.Trim().ToUpperInvariant();
        PublicToken = publicToken.Trim();
        LockedAt = utcNow;
        Status = InvoiceStatus.Issued;
    }

    public Payment RecordPayment(
        decimal amount,
        DateOnly paymentDate,
        PaymentMethod method,
        string? reference,
        string? notes,
        Guid? recordedByUserId,
        DateTimeOffset utcNow)
    {
        if (Status is not (InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid or InvoiceStatus.Overdue))
            throw new ConflictException($"Impossible d'enregistrer un paiement pour une facture au statut '{Status}'.");

        var roundedAmount = FinancialCalculator.RoundMoney(amount);
        if (roundedAmount <= 0)
            throw new DomainException("Le montant du paiement doit être strictement positif.");

        if (roundedAmount > RemainingAmount)
            throw new DomainException(
                $"Le montant du paiement ({roundedAmount:F3}) dépasse le solde restant dû ({RemainingAmount:F3}).");

        var payment = Payment.Create(
            TenantId,
            Id,
            roundedAmount,
            paymentDate,
            method,
            reference,
            notes,
            recordedByUserId,
            utcNow);

        _payments.Add(payment);
        AmountPaid = FinancialCalculator.RoundMoney(AmountPaid + roundedAmount);
        Status = RemainingAmount == 0m ? InvoiceStatus.Paid : InvoiceStatus.PartiallyPaid;

        return payment;
    }

    public void Cancel()
    {
        if (Status == InvoiceStatus.Cancelled)
            throw new ConflictException("Cette facture est déjà annulée.");

        if (Status == InvoiceStatus.Paid || AmountPaid > 0m)
            throw new ConflictException("Impossible d'annuler une facture ayant déjà reçu un paiement.");

        Status = InvoiceStatus.Cancelled;
    }

    public void MarkAsOverdue(DateOnly today)
    {
        if (Status is not (InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid))
            return;

        if (DueDate < today && RemainingAmount > 0m)
            Status = InvoiceStatus.Overdue;
    }

    private void RecalculateTotals()
    {
        SubtotalAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineSubtotal));
        DiscountAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineDiscountAmount));
        VatAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineVatAmount));
        TotalAmount = FinancialCalculator.RoundMoney(SubtotalAmount + VatAmount + StampDutyAmount);
    }

    private void EnsureEditable()
    {
        if (IsLocked)
            throw new ConflictException("Cette facture est verrouillée comptablement et ne peut plus être modifiée.");
    }

    private static void ValidateHeader(
        Guid clientId,
        DateOnly issueDate,
        DateOnly dueDate,
        string currency,
        decimal stampDutyAmount)
    {
        if (clientId == Guid.Empty)
            throw new DomainException("Le client est requis.");

        if (dueDate < issueDate)
            throw new DomainException("La date d'échéance doit être postérieure ou égale à la date d'émission.");

        if (string.IsNullOrWhiteSpace(currency) || currency.Trim().Length != 3)
            throw new DomainException("La devise doit contenir exactement 3 lettres (ex. TND, EUR, USD).");

        if (stampDutyAmount < 0)
            throw new DomainException("Le timbre fiscal ne peut pas être négatif.");
    }
}
