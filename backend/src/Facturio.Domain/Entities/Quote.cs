using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Quote : AuditableEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid ClientId { get; private set; }
    public string QuoteNumber { get; private set; } = string.Empty;
    public QuoteStatus Status { get; private set; } = QuoteStatus.Draft;
    public DateOnly IssueDate { get; private set; }
    public DateOnly ValidUntil { get; private set; }
    public string Currency { get; private set; } = "TND";
    public decimal SubtotalAmount { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal VatAmount { get; private set; }
    public decimal TotalAmount { get; private set; }
    public string? Notes { get; private set; }
    public string? TermsAndConditions { get; private set; }
    public string? PublicToken { get; private set; }
    public DateTimeOffset? PublicTokenExpiresAt { get; private set; }
    public DateTimeOffset? AcceptedAt { get; private set; }
    public string? AcceptedByName { get; private set; }
    public Guid? ConvertedInvoiceId { get; private set; }

    public Tenant Tenant { get; private set; } = null!;
    public Client Client { get; private set; } = null!;

    private readonly List<QuoteItem> _items = [];
    public IReadOnlyCollection<QuoteItem> Items => _items.AsReadOnly();

    private Quote()
    {
    }

    public static Quote Create(
        Guid tenantId,
        Guid clientId,
        string quoteNumber,
        DateOnly issueDate,
        DateOnly validUntil,
        string currency,
        string? notes = null,
        string? termsAndConditions = null)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        ValidateHeader(clientId, quoteNumber, issueDate, validUntil, currency);

        return new Quote
        {
            TenantId = tenantId,
            ClientId = clientId,
            QuoteNumber = quoteNumber.Trim().ToUpperInvariant(),
            Status = QuoteStatus.Draft,
            IssueDate = issueDate,
            ValidUntil = validUntil,
            Currency = currency.Trim().ToUpperInvariant(),
            Notes = notes?.Trim(),
            TermsAndConditions = termsAndConditions?.Trim()
        };
    }

    public void UpdateDraft(
        Guid clientId,
        DateOnly issueDate,
        DateOnly validUntil,
        string currency,
        string? notes,
        string? termsAndConditions)
    {
        EnsureDraft();
        ValidateHeader(clientId, QuoteNumber, issueDate, validUntil, currency);

        ClientId = clientId;
        IssueDate = issueDate;
        ValidUntil = validUntil;
        Currency = currency.Trim().ToUpperInvariant();
        Notes = notes?.Trim();
        TermsAndConditions = termsAndConditions?.Trim();
    }

    public void ReplaceItems(IEnumerable<QuoteItem> items)
    {
        EnsureDraft();

        var itemList = items.ToList();
        if (itemList.Count == 0)
            throw new DomainException("Un devis doit contenir au moins une ligne.");

        _items.Clear();
        _items.AddRange(itemList);
        RecalculateTotals();
    }

    public void MarkAsSent(string publicToken, DateTimeOffset? publicTokenExpiresAt = null)
    {
        if (Status is not (QuoteStatus.Draft or QuoteStatus.Sent))
            throw new ConflictException($"Impossible d'envoyer un devis au statut '{Status}'.");

        if (_items.Count == 0)
            throw new DomainException("Impossible d'envoyer un devis sans ligne.");

        if (string.IsNullOrWhiteSpace(publicToken))
            throw new DomainException("Un jeton public est requis lors de l'envoi d'un devis.");

        Status = QuoteStatus.Sent;
        PublicToken ??= publicToken.Trim();
        PublicTokenExpiresAt = publicTokenExpiresAt;
    }

    public void Accept(string? acceptedByName, DateTimeOffset utcNow)
    {
        if (Status != QuoteStatus.Sent)
            throw new ConflictException($"Seul un devis au statut 'Sent' peut être accepté (statut actuel : '{Status}').");

        Status = QuoteStatus.Accepted;
        AcceptedAt = utcNow;
        AcceptedByName = string.IsNullOrWhiteSpace(acceptedByName) ? null : acceptedByName.Trim();
    }

    public void Reject()
    {
        if (Status != QuoteStatus.Sent)
            throw new ConflictException($"Seul un devis au statut 'Sent' peut être refusé (statut actuel : '{Status}').");

        Status = QuoteStatus.Rejected;
    }

    public void MarkAsExpired()
    {
        if (Status != QuoteStatus.Sent)
            throw new ConflictException($"Seul un devis envoyé peut expirer (statut actuel : '{Status}').");

        Status = QuoteStatus.Expired;
    }

    public void MarkAsConverted(Guid invoiceId)
    {
        if (Status == QuoteStatus.Converted || ConvertedInvoiceId.HasValue)
            throw new ConflictException("Ce devis a déjà été converti en facture.");

        if (Status != QuoteStatus.Accepted)
            throw new ConflictException($"Seul un devis accepté peut être converti en facture (statut actuel : '{Status}').");

        if (invoiceId == Guid.Empty)
            throw new DomainException("L'identifiant de la facture créée est requis.");

        Status = QuoteStatus.Converted;
        ConvertedInvoiceId = invoiceId;
    }

    private void RecalculateTotals()
    {
        SubtotalAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineSubtotal));
        DiscountAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineDiscountAmount));
        VatAmount = FinancialCalculator.RoundMoney(_items.Sum(i => i.LineVatAmount));
        TotalAmount = FinancialCalculator.RoundMoney(SubtotalAmount + VatAmount);
    }

    private void EnsureDraft()
    {
        if (Status != QuoteStatus.Draft)
            throw new ConflictException($"Ce devis n'est plus modifiable (statut actuel : '{Status}').");
    }

    private static void ValidateHeader(
        Guid clientId,
        string quoteNumber,
        DateOnly issueDate,
        DateOnly validUntil,
        string currency)
    {
        if (clientId == Guid.Empty)
            throw new DomainException("Le client est requis.");

        if (string.IsNullOrWhiteSpace(quoteNumber))
            throw new DomainException("Le numéro de devis est requis.");

        if (validUntil < issueDate)
            throw new DomainException("La date de validité doit être postérieure ou égale à la date d'émission.");

        if (string.IsNullOrWhiteSpace(currency) || currency.Trim().Length != 3)
            throw new DomainException("La devise doit contenir exactement 3 lettres (ex. TND, EUR, USD).");
    }
}
