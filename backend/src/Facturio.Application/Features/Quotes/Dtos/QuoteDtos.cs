using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.Quotes.Dtos;

public sealed record QuoteItemDto(
    Guid Id,
    Guid? CatalogItemId,
    int LineOrder,
    string Description,
    string Unit,
    decimal Quantity,
    decimal UnitPrice,
    decimal DiscountRate,
    decimal VatRate,
    decimal LineDiscountAmount,
    decimal LineSubtotal,
    decimal LineVatAmount,
    decimal LineTotal);

public sealed record QuoteSummaryDto(
    Guid Id,
    Guid ClientId,
    string ClientName,
    string QuoteNumber,
    QuoteStatus Status,
    DateOnly IssueDate,
    DateOnly ValidUntil,
    string Currency,
    decimal SubtotalAmount,
    decimal VatAmount,
    decimal TotalAmount,
    Guid? ConvertedInvoiceId,
    DateTimeOffset CreatedAt);

public sealed record QuoteDto(
    Guid Id,
    Guid ClientId,
    string ClientName,
    string ClientEmail,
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
    string? PublicToken,
    DateTimeOffset? PublicTokenExpiresAt,
    DateTimeOffset? AcceptedAt,
    string? AcceptedByName,
    Guid? ConvertedInvoiceId,
    IReadOnlyList<QuoteItemDto> Items,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class QuoteMappings
{
    public static QuoteItemDto ToDto(this QuoteItem item) => new(
        item.Id,
        item.CatalogItemId,
        item.LineOrder,
        item.Description,
        item.Unit,
        item.Quantity,
        item.UnitPrice,
        item.DiscountRate,
        item.VatRate,
        item.LineDiscountAmount,
        item.LineSubtotal,
        item.LineVatAmount,
        item.LineTotal);

    public static QuoteSummaryDto ToSummaryDto(this Quote quote) => new(
        quote.Id,
        quote.ClientId,
        quote.Client?.CompanyName ?? string.Empty,
        quote.QuoteNumber,
        quote.Status,
        quote.IssueDate,
        quote.ValidUntil,
        quote.Currency,
        quote.SubtotalAmount,
        quote.VatAmount,
        quote.TotalAmount,
        quote.ConvertedInvoiceId,
        quote.CreatedAt);

    public static QuoteDto ToDto(this Quote quote) => new(
        quote.Id,
        quote.ClientId,
        quote.Client?.CompanyName ?? string.Empty,
        quote.Client?.Email ?? string.Empty,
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
        quote.PublicToken,
        quote.PublicTokenExpiresAt,
        quote.AcceptedAt,
        quote.AcceptedByName,
        quote.ConvertedInvoiceId,
        quote.Items.OrderBy(i => i.LineOrder).Select(i => i.ToDto()).ToList(),
        quote.CreatedAt,
        quote.UpdatedAt);
}
