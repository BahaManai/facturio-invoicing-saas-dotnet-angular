using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class CatalogItem : AuditableEntity, ITenantEntity, ISoftDeletable
{
    public Guid TenantId { get; set; }
    public string? Code { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public string Unit { get; private set; } = "Unité";
    public decimal UnitPrice { get; private set; }
    public decimal DefaultVatRate { get; private set; }
    public bool IsActive { get; private set; } = true;
    public bool IsDeleted { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }

    public Tenant Tenant { get; private set; } = null!;

    private CatalogItem()
    {
    }

    public static CatalogItem Create(
        Guid tenantId,
        string name,
        decimal unitPrice,
        decimal defaultVatRate,
        string? code = null,
        string? description = null,
        string unit = "Unité")
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        Validate(name, unitPrice, defaultVatRate, unit, code);

        return new CatalogItem
        {
            TenantId = tenantId,
            Code = string.IsNullOrWhiteSpace(code) ? null : code.Trim().ToUpperInvariant(),
            Name = name.Trim(),
            Description = description?.Trim(),
            Unit = string.IsNullOrWhiteSpace(unit) ? "Unité" : unit.Trim(),
            UnitPrice = FinancialCalculator.RoundMoney(unitPrice),
            DefaultVatRate = defaultVatRate,
            IsActive = true
        };
    }

    public void Update(
        string name,
        decimal unitPrice,
        decimal defaultVatRate,
        string? code,
        string? description,
        string unit,
        bool isActive)
    {
        Validate(name, unitPrice, defaultVatRate, unit, code);

        Code = string.IsNullOrWhiteSpace(code) ? null : code.Trim().ToUpperInvariant();
        Name = name.Trim();
        Description = description?.Trim();
        Unit = string.IsNullOrWhiteSpace(unit) ? "Unité" : unit.Trim();
        UnitPrice = FinancialCalculator.RoundMoney(unitPrice);
        DefaultVatRate = defaultVatRate;
        IsActive = isActive;
    }

    public void SetActive(bool isActive) => IsActive = isActive;

    private static void Validate(
        string name,
        decimal unitPrice,
        decimal defaultVatRate,
        string unit,
        string? code)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new DomainException("Le nom du produit ou service est requis.");

        if (unitPrice < 0)
            throw new DomainException("Le prix unitaire ne peut pas être négatif.");

        if (defaultVatRate is < 0 or > 100)
            throw new DomainException("Le taux de TVA par défaut doit être compris entre 0 et 100 %.");

        if (string.IsNullOrWhiteSpace(unit) || unit.Trim().Length > 30)
            throw new DomainException("L'unité doit contenir entre 1 et 30 caractères.");

        if (code is not null && code.Trim().Length > 50)
            throw new DomainException("Le code article ne peut pas dépasser 50 caractères.");
    }
}
