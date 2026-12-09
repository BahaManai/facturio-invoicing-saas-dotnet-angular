using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Common.Interfaces;

public sealed record ClientStatementInvoiceLine(
    string InvoiceNumber,
    DateOnly IssueDate,
    DateOnly DueDate,
    InvoiceStatus Status,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal RemainingAmount);

public sealed record ClientStatementPaymentLine(
    DateOnly PaymentDate,
    string InvoiceNumber,
    PaymentMethod Method,
    string? Reference,
    decimal Amount);

public sealed record ClientStatementModel(
    Tenant Tenant,
    Client Client,
    DateOnly? FromDate,
    DateOnly? ToDate,
    DateOnly GeneratedOn,
    string Currency,
    decimal TotalInvoiced,
    decimal TotalPaid,
    decimal TotalOverdue,
    decimal TotalRemaining,
    IReadOnlyList<ClientStatementInvoiceLine> Invoices,
    IReadOnlyList<ClientStatementPaymentLine> Payments);

public interface IPdfDocumentGenerator
{
    byte[] GenerateQuotePdf(Quote quote, Tenant tenant);
    byte[] GenerateInvoicePdf(Invoice invoice, Tenant tenant);
    byte[] GenerateClientStatementPdf(ClientStatementModel statement);
}
