using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.Invoices.Dtos;

public sealed record InvoiceItemDto(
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

public sealed record PaymentDto(
    Guid Id,
    Guid InvoiceId,
    string? InvoiceNumber,
    decimal Amount,
    DateOnly PaymentDate,
    PaymentMethod Method,
    string? Reference,
    string? Notes,
    Guid? RecordedByUserId,
    DateTimeOffset CreatedAt);

public sealed record InvoiceSummaryDto(
    Guid Id,
    Guid ClientId,
    string ClientName,
    Guid? SourceQuoteId,
    string InvoiceNumber,
    InvoiceStatus Status,
    DateOnly IssueDate,
    DateOnly DueDate,
    string Currency,
    decimal SubtotalAmount,
    decimal VatAmount,
    decimal StampDutyAmount,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal RemainingAmount,
    bool IsLocked,
    DateTimeOffset CreatedAt);

public sealed record InvoiceDto(
    Guid Id,
    Guid ClientId,
    string ClientName,
    string ClientEmail,
    Guid? SourceQuoteId,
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
    string? PublicToken,
    DateTimeOffset? LockedAt,
    bool IsLocked,
    IReadOnlyList<InvoiceItemDto> Items,
    IReadOnlyList<PaymentDto> Payments,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class InvoiceMappings
{
    public static InvoiceItemDto ToDto(this InvoiceItem item) => new(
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

    public static PaymentDto ToDto(this Payment payment) => new(
        payment.Id,
        payment.InvoiceId,
        payment.Invoice?.InvoiceNumber,
        payment.Amount,
        payment.PaymentDate,
        payment.Method,
        payment.Reference,
        payment.Notes,
        payment.RecordedByUserId,
        payment.CreatedAt);

    public static InvoiceSummaryDto ToSummaryDto(this Invoice invoice) => new(
        invoice.Id,
        invoice.ClientId,
        invoice.Client?.CompanyName ?? string.Empty,
        invoice.SourceQuoteId,
        invoice.InvoiceNumber,
        invoice.Status,
        invoice.IssueDate,
        invoice.DueDate,
        invoice.Currency,
        invoice.SubtotalAmount,
        invoice.VatAmount,
        invoice.StampDutyAmount,
        invoice.TotalAmount,
        invoice.AmountPaid,
        invoice.RemainingAmount,
        invoice.IsLocked,
        invoice.CreatedAt);

    public static InvoiceDto ToDto(this Invoice invoice) => new(
        invoice.Id,
        invoice.ClientId,
        invoice.Client?.CompanyName ?? string.Empty,
        invoice.Client?.Email ?? string.Empty,
        invoice.SourceQuoteId,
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
        invoice.PublicToken,
        invoice.LockedAt,
        invoice.IsLocked,
        invoice.Items.OrderBy(i => i.LineOrder).Select(i => i.ToDto()).ToList(),
        invoice.Payments.OrderByDescending(p => p.PaymentDate).ThenByDescending(p => p.CreatedAt).Select(p => p.ToDto()).ToList(),
        invoice.CreatedAt,
        invoice.UpdatedAt);
}
