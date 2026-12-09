using Facturio.Domain.Entities;

namespace Facturio.Application.Features.Tenants.Dtos;

public sealed record TenantDto(
    Guid Id,
    string Name,
    string? LegalName,
    string? TaxId,
    string Email,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string DefaultCurrency,
    decimal DefaultVatRate,
    string QuotePrefix,
    string InvoicePrefix,
    int DefaultPaymentTermsDays,
    decimal StampDutyAmount,
    string? BankDetails,
    string? LegalFooterNote,
    string? LogoUrl,
    bool IsActive,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class TenantMappings
{
    public static string? BuildLogoUrl(this Tenant tenant)
    {
        if (string.IsNullOrWhiteSpace(tenant.LogoStorageKey))
            return null;

        var version = (tenant.LogoUpdatedAt ?? tenant.UpdatedAt).ToUnixTimeMilliseconds();
        return $"/api/public/tenants/{tenant.Id}/logo?v={version}";
    }

    public static TenantDto ToDto(this Tenant tenant) => new(
        tenant.Id,
        tenant.Name,
        tenant.LegalName,
        tenant.TaxId,
        tenant.Email,
        tenant.Phone,
        tenant.Address,
        tenant.City,
        tenant.Country,
        tenant.DefaultCurrency,
        tenant.DefaultVatRate,
        tenant.QuotePrefix,
        tenant.InvoicePrefix,
        tenant.DefaultPaymentTermsDays,
        tenant.StampDutyAmount,
        tenant.BankDetails,
        tenant.LegalFooterNote,
        tenant.BuildLogoUrl(),
        tenant.IsActive,
        tenant.CreatedAt,
        tenant.UpdatedAt);
}
