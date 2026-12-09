using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Common.Utilities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Accounting.Queries.ExportInvoicesCsv;

public sealed record ExportInvoicesCsvQuery(
    DateOnly? FromDate = null,
    DateOnly? ToDate = null,
    InvoiceStatus? Status = null) : IRequest<CsvFileResult>;

public sealed class ExportInvoicesCsvQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<ExportInvoicesCsvQuery, CsvFileResult>
{
    public async Task<CsvFileResult> Handle(ExportInvoicesCsvQuery request, CancellationToken cancellationToken)
    {
        tenantContext.GetRequiredTenantId();

        if (request.FromDate.HasValue && request.ToDate.HasValue && request.FromDate.Value > request.ToDate.Value)
            throw new DomainException("La date de début doit être antérieure ou égale à la date de fin.");

        var query = dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .AsQueryable();

        if (request.FromDate.HasValue)
            query = query.Where(i => i.IssueDate >= request.FromDate.Value);

        if (request.ToDate.HasValue)
            query = query.Where(i => i.IssueDate <= request.ToDate.Value);

        if (request.Status.HasValue)
            query = query.Where(i => i.Status == request.Status.Value);

        var invoices = await query
            .OrderBy(i => i.IssueDate)
            .ThenBy(i => i.InvoiceNumber)
            .ToListAsync(cancellationToken);

        var csv = new CsvExportBuilder()
            .AddHeader(
                "Numero",
                "DateEmission",
                "DateEcheance",
                "Client",
                "MatriculeFiscal",
                "Statut",
                "Devise",
                "TotalHT",
                "Remises",
                "TVA",
                "TimbreFiscal",
                "TotalTTC",
                "MontantPaye",
                "ResteAPayer");

        foreach (var inv in invoices)
        {
            csv.AddRow(
                inv.InvoiceNumber,
                CsvExportBuilder.FormatDate(inv.IssueDate),
                CsvExportBuilder.FormatDate(inv.DueDate),
                inv.Client.CompanyName,
                inv.Client.TaxNumber,
                FormatStatus(inv.Status),
                inv.Currency,
                CsvExportBuilder.FormatAmount(inv.SubtotalAmount, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.DiscountAmount, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.VatAmount, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.StampDutyAmount, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.TotalAmount, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.AmountPaid, inv.Currency),
                CsvExportBuilder.FormatAmount(inv.RemainingAmount, inv.Currency));
        }

        var stamp = dateTimeProvider.UtcNow.UtcDateTime.ToString("yyyyMMdd");
        return new CsvFileResult(csv.BuildBytes(), $"facturio-factures-{stamp}.csv");
    }

    private static string FormatStatus(InvoiceStatus status) => status switch
    {
        InvoiceStatus.Draft => "Brouillon",
        InvoiceStatus.Issued => "Émise",
        InvoiceStatus.PartiallyPaid => "Paiement partiel",
        InvoiceStatus.Paid => "Payée",
        InvoiceStatus.Overdue => "En retard",
        InvoiceStatus.Cancelled => "Annulée",
        _ => status.ToString()
    };
}
