using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Client : AuditableEntity, ITenantEntity, ISoftDeletable
{
    public Guid TenantId { get; set; }
    public string CompanyName { get; private set; } = string.Empty;
    public string? ContactName { get; private set; }
    public string Email { get; private set; } = string.Empty;
    public string? Phone { get; private set; }
    public string? Address { get; private set; }
    public string? City { get; private set; }
    public string? Country { get; private set; }
    public string? TaxNumber { get; private set; }
    public int? DefaultPaymentTermsDays { get; private set; }
    public string? Notes { get; private set; }
    public bool IsDeleted { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }

    public Tenant Tenant { get; private set; } = null!;

    private Client()
    {
    }

    public static Client Create(
        Guid tenantId,
        string companyName,
        string email,
        string? contactName = null,
        string? phone = null,
        string? address = null,
        string? city = null,
        string? country = null,
        string? taxNumber = null,
        int? defaultPaymentTermsDays = null,
        string? notes = null)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        Validate(companyName, email, defaultPaymentTermsDays);

        return new Client
        {
            TenantId = tenantId,
            CompanyName = companyName.Trim(),
            ContactName = contactName?.Trim(),
            Email = email.Trim().ToLowerInvariant(),
            Phone = phone?.Trim(),
            Address = address?.Trim(),
            City = city?.Trim(),
            Country = country?.Trim(),
            TaxNumber = taxNumber?.Trim(),
            DefaultPaymentTermsDays = defaultPaymentTermsDays,
            Notes = notes?.Trim()
        };
    }

    public void Update(
        string companyName,
        string email,
        string? contactName,
        string? phone,
        string? address,
        string? city,
        string? country,
        string? taxNumber,
        int? defaultPaymentTermsDays,
        string? notes)
    {
        Validate(companyName, email, defaultPaymentTermsDays);

        CompanyName = companyName.Trim();
        ContactName = contactName?.Trim();
        Email = email.Trim().ToLowerInvariant();
        Phone = phone?.Trim();
        Address = address?.Trim();
        City = city?.Trim();
        Country = country?.Trim();
        TaxNumber = taxNumber?.Trim();
        DefaultPaymentTermsDays = defaultPaymentTermsDays;
        Notes = notes?.Trim();
    }

    private static void Validate(string companyName, string email, int? defaultPaymentTermsDays)
    {
        if (string.IsNullOrWhiteSpace(companyName))
            throw new DomainException("Le nom du client ou de l'entreprise est requis.");

        if (string.IsNullOrWhiteSpace(email))
            throw new DomainException("L'adresse e-mail du client est requise.");

        if (defaultPaymentTermsDays is < 0 or > 365)
            throw new DomainException("Le délai de paiement client doit être compris entre 0 et 365 jours.");
    }
}
