using System.Globalization;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Common.Utilities;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Accounting.Queries.ExportClientsCsv;

public sealed record ExportClientsCsvQuery : IRequest<CsvFileResult>;

public sealed class ExportClientsCsvQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<ExportClientsCsvQuery, CsvFileResult>
{
    public async Task<CsvFileResult> Handle(ExportClientsCsvQuery request, CancellationToken cancellationToken)
    {
        tenantContext.GetRequiredTenantId();

        var clients = await dbContext.Clients
            .AsNoTracking()
            .OrderBy(c => c.CompanyName)
            .ToListAsync(cancellationToken);

        var csv = new CsvExportBuilder()
            .AddHeader(
                "RaisonSociale",
                "Contact",
                "Email",
                "Telephone",
                "MatriculeFiscal",
                "Adresse",
                "Ville",
                "Pays",
                "DelaiPaiementJours");

        foreach (var client in clients)
        {
            csv.AddRow(
                client.CompanyName,
                client.ContactName,
                client.Email,
                client.Phone,
                client.TaxNumber,
                client.Address,
                client.City,
                client.Country,
                client.DefaultPaymentTermsDays?.ToString(CultureInfo.InvariantCulture));
        }

        var stamp = dateTimeProvider.UtcNow.UtcDateTime.ToString("yyyyMMdd");
        return new CsvFileResult(csv.BuildBytes(), $"facturio-clients-{stamp}.csv");
    }
}
