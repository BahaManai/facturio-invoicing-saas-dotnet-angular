using System.Text;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Domain.Common;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Clients.Queries.GetClientStatementPdf;

public sealed record GetClientStatementPdfQuery(
    Guid ClientId,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null) : IRequest<PdfFileResult>;

public sealed class GetClientStatementPdfQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IPdfDocumentGenerator pdfGenerator,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<GetClientStatementPdfQuery, PdfFileResult>
{
    public async Task<PdfFileResult> Handle(GetClientStatementPdfQuery request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        if (request.FromDate.HasValue && request.ToDate.HasValue && request.FromDate.Value > request.ToDate.Value)
            throw new DomainException("La date de début doit être antérieure ou égale à la date de fin.");

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var client = await dbContext.Clients
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.ClientId, cancellationToken)
            ?? throw new NotFoundException(nameof(Client), request.ClientId);

        var invoicesQuery = dbContext.Invoices
            .AsNoTracking()
            .Where(i => i.ClientId == client.Id &&
                        i.Status != InvoiceStatus.Draft &&
                        i.Status != InvoiceStatus.Cancelled);

        if (request.FromDate.HasValue)
            invoicesQuery = invoicesQuery.Where(i => i.IssueDate >= request.FromDate.Value);

        if (request.ToDate.HasValue)
            invoicesQuery = invoicesQuery.Where(i => i.IssueDate <= request.ToDate.Value);

        var invoices = await invoicesQuery
            .OrderBy(i => i.IssueDate)
            .ThenBy(i => i.InvoiceNumber)
            .ToListAsync(cancellationToken);

        var paymentsQuery = dbContext.Payments
            .AsNoTracking()
            .Include(p => p.Invoice)
            .Where(p => p.Invoice.ClientId == client.Id &&
                        p.Invoice.Status != InvoiceStatus.Cancelled);

        if (request.FromDate.HasValue)
            paymentsQuery = paymentsQuery.Where(p => p.PaymentDate >= request.FromDate.Value);

        if (request.ToDate.HasValue)
            paymentsQuery = paymentsQuery.Where(p => p.PaymentDate <= request.ToDate.Value);

        var payments = (await paymentsQuery.ToListAsync(cancellationToken))
            .OrderByDescending(p => p.PaymentDate)
            .ThenByDescending(p => p.CreatedAt)
            .ToList();

        var currency = invoices.FirstOrDefault()?.Currency ?? tenant.DefaultCurrency;
        var totalInvoiced = FinancialCalculator.RoundMoney(invoices.Sum(i => i.TotalAmount));
        var totalPaid = FinancialCalculator.RoundMoney(invoices.Sum(i => i.AmountPaid));
        var totalOverdue = FinancialCalculator.RoundMoney(
            invoices.Where(i => i.Status == InvoiceStatus.Overdue).Sum(i => i.RemainingAmount));
        var totalRemaining = FinancialCalculator.RoundMoney(invoices.Sum(i => i.RemainingAmount));

        var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);

        var model = new ClientStatementModel(
            Tenant: tenant,
            Client: client,
            FromDate: request.FromDate,
            ToDate: request.ToDate,
            GeneratedOn: today,
            Currency: currency,
            TotalInvoiced: totalInvoiced,
            TotalPaid: totalPaid,
            TotalOverdue: totalOverdue,
            TotalRemaining: totalRemaining,
            Invoices: invoices.Select(i => new ClientStatementInvoiceLine(
                i.InvoiceNumber,
                i.IssueDate,
                i.DueDate,
                i.Status,
                i.TotalAmount,
                i.AmountPaid,
                i.RemainingAmount)).ToList(),
            Payments: payments.Select(p => new ClientStatementPaymentLine(
                p.PaymentDate,
                p.Invoice.InvoiceNumber,
                p.Method,
                p.Reference,
                p.Amount)).ToList());

        var pdfBytes = pdfGenerator.GenerateClientStatementPdf(model);
        var slug = BuildSafeFileSlug(client.CompanyName);
        var fileName = $"Releve-{slug}-{today:yyyyMMdd}.pdf";

        return new PdfFileResult(pdfBytes, fileName);
    }

    private static string BuildSafeFileSlug(string name)
    {
        var sb = new StringBuilder();
        foreach (var ch in name.Trim())
        {
            if (char.IsLetterOrDigit(ch))
                sb.Append(ch);
            else if (ch is ' ' or '-' or '_')
                sb.Append('-');
        }

        var slug = sb.ToString().Trim('-');
        while (slug.Contains("--", StringComparison.Ordinal))
            slug = slug.Replace("--", "-", StringComparison.Ordinal);

        if (string.IsNullOrWhiteSpace(slug))
            return "Client";

        return slug.Length > 40 ? slug[..40] : slug;
    }
}
