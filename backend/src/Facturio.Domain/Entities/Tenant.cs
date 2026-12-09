using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Tenant : AuditableEntity
{
    public string Name { get; private set; } = string.Empty;
    public string? LegalName { get; private set; }
    public string? TaxId { get; private set; }
    public string Email { get; private set; } = string.Empty;
    public string? Phone { get; private set; }
    public string? Address { get; private set; }
    public string? City { get; private set; }
    public string? Country { get; private set; }
    public string DefaultCurrency { get; private set; } = "TND";
    public decimal DefaultVatRate { get; private set; } = 19.00m;
    public string QuotePrefix { get; private set; } = "DEV";
    public string InvoicePrefix { get; private set; } = "FAC";
    public int DefaultPaymentTermsDays { get; private set; } = 30;
    public decimal StampDutyAmount { get; private set; }
    public string? BankDetails { get; private set; }
    public string? LegalFooterNote { get; private set; }
    public string? LogoStorageKey { get; private set; }
    public DateTimeOffset? LogoUpdatedAt { get; private set; }
    public bool IsActive { get; private set; } = true;

    private readonly List<User> _users = [];
    public IReadOnlyCollection<User> Users => _users.AsReadOnly();

    private readonly List<Client> _clients = [];
    public IReadOnlyCollection<Client> Clients => _clients.AsReadOnly();

    private Tenant()
    {
    }

    public static Tenant Create(
        string name,
        string email,
        string defaultCurrency = "TND",
        decimal defaultVatRate = 19.00m,
        string quotePrefix = "DEV",
        string invoicePrefix = "FAC",
        int defaultPaymentTermsDays = 30,
        decimal stampDutyAmount = 0m,
        string? taxId = null,
        string? legalName = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Le nom de l'entreprise est requis.");

        if (string.IsNullOrWhiteSpace(email))
            throw new DomainException("L'adresse e-mail de l'entreprise est requise.");

        ValidateFiscalParameters(defaultCurrency, defaultVatRate, quotePrefix, invoicePrefix, defaultPaymentTermsDays, stampDutyAmount);

        return new Tenant
        {
            Name = name.Trim(),
            LegalName = string.IsNullOrWhiteSpace(legalName) ? name.Trim() : legalName.Trim(),
            TaxId = taxId?.Trim(),
            Email = email.Trim().ToLowerInvariant(),
            DefaultCurrency = defaultCurrency.Trim().ToUpperInvariant(),
            DefaultVatRate = defaultVatRate,
            QuotePrefix = quotePrefix.Trim().ToUpperInvariant(),
            InvoicePrefix = invoicePrefix.Trim().ToUpperInvariant(),
            DefaultPaymentTermsDays = defaultPaymentTermsDays,
            StampDutyAmount = stampDutyAmount,
            IsActive = true
        };
    }

    public void UpdateProfile(
        string name,
        string? legalName,
        string? taxId,
        string email,
        string? phone,
        string? address,
        string? city,
        string? country,
        string defaultCurrency,
        decimal defaultVatRate,
        string quotePrefix,
        string invoicePrefix,
        int defaultPaymentTermsDays,
        decimal stampDutyAmount,
        string? bankDetails,
        string? legalFooterNote)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Le nom de l'entreprise est requis.");

        if (string.IsNullOrWhiteSpace(email))
            throw new DomainException("L'adresse e-mail de l'entreprise est requise.");

        ValidateFiscalParameters(defaultCurrency, defaultVatRate, quotePrefix, invoicePrefix, defaultPaymentTermsDays, stampDutyAmount);

        Name = name.Trim();
        LegalName = legalName?.Trim();
        TaxId = taxId?.Trim();
        Email = email.Trim().ToLowerInvariant();
        Phone = phone?.Trim();
        Address = address?.Trim();
        City = city?.Trim();
        Country = country?.Trim();
        DefaultCurrency = defaultCurrency.Trim().ToUpperInvariant();
        DefaultVatRate = defaultVatRate;
        QuotePrefix = quotePrefix.Trim().ToUpperInvariant();
        InvoicePrefix = invoicePrefix.Trim().ToUpperInvariant();
        DefaultPaymentTermsDays = defaultPaymentTermsDays;
        StampDutyAmount = stampDutyAmount;
        BankDetails = bankDetails?.Trim();
        LegalFooterNote = legalFooterNote?.Trim();
    }

    public void SetLogo(string storageKey, DateTimeOffset utcNow)
    {
        if (string.IsNullOrWhiteSpace(storageKey))
            throw new DomainException("La clé de stockage du logo est requise.");

        var trimmed = storageKey.Trim();
        if (trimmed.Length > 260)
            throw new DomainException("La clé de stockage du logo ne doit pas dépasser 260 caractères.");

        LogoStorageKey = trimmed;
        LogoUpdatedAt = utcNow;
    }

    public void RemoveLogo()
    {
        LogoStorageKey = null;
        LogoUpdatedAt = null;
    }

    private static void ValidateFiscalParameters(
        string defaultCurrency,
        decimal defaultVatRate,
        string quotePrefix,
        string invoicePrefix,
        int defaultPaymentTermsDays,
        decimal stampDutyAmount)
    {
        if (string.IsNullOrWhiteSpace(defaultCurrency) || defaultCurrency.Trim().Length != 3)
            throw new DomainException("La devise doit être un code ISO sur 3 lettres (ex. TND, EUR, USD).");

        if (defaultVatRate < 0 || defaultVatRate > 100)
            throw new DomainException("Le taux de TVA doit être compris entre 0 et 100.");

        if (string.IsNullOrWhiteSpace(quotePrefix) || quotePrefix.Trim().Length > 10)
            throw new DomainException("Le préfixe de devis doit contenir entre 1 et 10 caractères.");

        if (string.IsNullOrWhiteSpace(invoicePrefix) || invoicePrefix.Trim().Length > 10)
            throw new DomainException("Le préfixe de facture doit contenir entre 1 et 10 caractères.");

        if (defaultPaymentTermsDays < 0 || defaultPaymentTermsDays > 365)
            throw new DomainException("Le délai de paiement par défaut doit être compris entre 0 et 365 jours.");

        if (stampDutyAmount < 0)
            throw new DomainException("Le timbre fiscal ne peut pas être négatif.");
    }
}
