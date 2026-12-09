using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Common.Utilities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Accounting.Queries.ExportPaymentsCsv;

public sealed record ExportPaymentsCsvQuery(
    DateOnly? FromDate = null,
    DateOnly? ToDate = null) : IRequest<CsvFileResult>;

public sealed class ExportPaymentsCsvQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<ExportPaymentsCsvQuery, CsvFileResult>
{
    public async Task<CsvFileResult> Handle(ExportPaymentsCsvQuery request, CancellationToken cancellationToken)
    {
        tenantContext.GetRequiredTenantId();

        if (request.FromDate.HasValue && request.ToDate.HasValue && request.FromDate.Value > request.ToDate.Value)
            throw new DomainException("La date de début doit être antérieure ou égale à la date de fin.");

        var query = dbContext.Payments
            .AsNoTracking()
            .Include(p => p.Invoice)
            .ThenInclude(i => i.Client)
            .AsQueryable();

        if (request.FromDate.HasValue)
            query = query.Where(p => p.PaymentDate >= request.FromDate.Value);

        if (request.ToDate.HasValue)
            query = query.Where(p => p.PaymentDate <= request.ToDate.Value);

        var payments = (await query
            .OrderBy(p => p.PaymentDate)
            .ToListAsync(cancellationToken))
            .OrderBy(p => p.PaymentDate)
            .ThenBy(p => p.CreatedAt)
            .ToList();

        var csv = new CsvExportBuilder()
            .AddHeader(
                "DatePaiement",
                "NumeroFacture",
                "Client",
                "MatriculeFiscal",
                "Montant",
                "Devise",
                "ModePaiement",
                "Reference",
                "Notes");

        foreach (var payment in payments)
        {
            csv.AddRow(
                CsvExportBuilder.FormatDate(payment.PaymentDate),
                payment.Invoice.InvoiceNumber,
                payment.Invoice.Client.CompanyName,
                payment.Invoice.Client.TaxNumber,
                CsvExportBuilder.FormatAmount(payment.Amount, payment.Invoice.Currency),
                payment.Invoice.Currency,
                FormatMethod(payment.Method),
                payment.Reference,
                payment.Notes);
        }

        var stamp = dateTimeProvider.UtcNow.UtcDateTime.ToString("yyyyMMdd");
        return new CsvFileResult(csv.BuildBytes(), $"facturio-paiements-{stamp}.csv");
    }

    private static string FormatMethod(PaymentMethod method) => method switch
    {
        PaymentMethod.BankTransfer => "Virement bancaire",
        PaymentMethod.Check => "Chèque",
        PaymentMethod.Cash => "Espèces",
        PaymentMethod.Card => "Carte bancaire",
        PaymentMethod.Other => "Autre",
        _ => method.ToString()
    };
}
