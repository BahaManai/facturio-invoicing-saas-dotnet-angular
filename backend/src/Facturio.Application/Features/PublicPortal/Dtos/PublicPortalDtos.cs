using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.PublicPortal.Dtos;

public sealed record PublicCompanyDto(
    string Name,
    string? LegalName,
    string? TaxId,
    string Email,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string? BankDetails,
    string? LegalFooterNote,
    string? LogoUrl = null);

public sealed record PublicClientDto(
    string CompanyName,
    string? ContactName,
    string Email,
    string? Address,
    string? City,
    string? Country,
    string? TaxNumber);

public sealed record PublicLineItemDto(
    int LineOrder,
    string Description,
    string Unit,
    decimal Quantity,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal VatRate,
    decimal LineSubtotal,
    decimal LineVatAmount,
    decimal LineTotal);

public sealed record PublicQuoteDto(
    string QuoteNumber,
    QuoteStatus Status,
    DateOnly IssueDate,
    DateOnly ValidUntil,
    string Currency,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal VatAmount,
    decimal TotalAmount,
    string? Notes,
    string? TermsAndConditions,
    DateTimeOffset? AcceptedAt,
    string? AcceptedByName,
    bool CanRespond,
    PublicCompanyDto Company,
    PublicClientDto Client,
    IReadOnlyList<PublicLineItemDto> Items);

public sealed record PublicInvoiceDto(
    string InvoiceNumber,
    InvoiceStatus Status,
    DateOnly IssueDate,
    DateOnly DueDate,
    string Currency,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal VatAmount,
    decimal StampDutyAmount,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal RemainingAmount,
    string? Notes,
    PublicCompanyDto Company,
    PublicClientDto Client,
    IReadOnlyList<PublicLineItemDto> Items);

public static class PublicPortalMappings
{
    public static PublicCompanyDto ToPublicCompanyDto(this Tenant tenant) => new(
        tenant.Name,
        tenant.LegalName,
        tenant.TaxId,
        tenant.Email,
        tenant.Phone,
        tenant.Address,
        tenant.City,
        tenant.Country,
        tenant.BankDetails,
        tenant.LegalFooterNote,
        tenant.BuildLogoUrl());

    public static PublicClientDto ToPublicClientDto(this Client client) => new(
        client.CompanyName,
        client.ContactName,
        client.Email,
        client.Address,
        client.City,
        client.Country,
        client.TaxNumber);

    public static PublicQuoteDto ToPublicDto(this Quote quote, DateTimeOffset utcNow)
    {
        var today = DateOnly.FromDateTime(utcNow.UtcDateTime);
        var tokenValid = !quote.PublicTokenExpiresAt.HasValue || quote.PublicTokenExpiresAt.Value > utcNow;
        var canRespond = quote.Status == QuoteStatus.Sent && tokenValid && quote.ValidUntil >= today;

        return new PublicQuoteDto(
            quote.QuoteNumber,
            quote.Status,
            quote.IssueDate,
            quote.ValidUntil,
            quote.Currency,
            quote.SubtotalAmount,
            quote.DiscountAmount,
            quote.VatAmount,
            quote.TotalAmount,
            quote.Notes,
            quote.TermsAndConditions,
            quote.AcceptedAt,
            quote.AcceptedByName,
            canRespond,
            quote.Tenant.ToPublicCompanyDto(),
            quote.Client.ToPublicClientDto(),
            quote.Items.OrderBy(i => i.LineOrder).Select(i => new PublicLineItemDto(
                i.LineOrder, i.Description, i.Unit, i.Quantity, i.UnitPrice,
                i.DiscountRate, i.VatRate, i.LineSubtotal, i.LineVatAmount, i.LineTotal)).ToList());
    }

    public static PublicInvoiceDto ToPublicDto(this Invoice invoice) => new(
        invoice.InvoiceNumber,
        invoice.Status,
        invoice.IssueDate,
        invoice.DueDate,
        invoice.Currency,
        invoice.SubtotalAmount,
        invoice.DiscountAmount,
        invoice.VatAmount,
        invoice.StampDutyAmount,
        invoice.TotalAmount,
        invoice.AmountPaid,
        invoice.RemainingAmount,
        invoice.Notes,
        invoice.Tenant.ToPublicCompanyDto(),
        invoice.Client.ToPublicClientDto(),
        invoice.Items.OrderBy(i => i.LineOrder).Select(i => new PublicLineItemDto(
            i.LineOrder, i.Description, i.Unit, i.Quantity, i.UnitPrice,
            i.DiscountRate, i.VatRate, i.LineSubtotal, i.LineVatAmount, i.LineTotal)).ToList());
}
