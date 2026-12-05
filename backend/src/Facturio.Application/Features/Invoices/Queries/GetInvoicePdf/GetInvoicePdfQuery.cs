using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Queries.GetInvoicePdf;

public sealed record GetInvoicePdfQuery(Guid Id) : IRequest<PdfFileResult>;

public sealed class GetInvoicePdfQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IPdfDocumentGenerator pdfGenerator)
    : IRequestHandler<GetInvoicePdfQuery, PdfFileResult>
{
    public async Task<PdfFileResult> Handle(GetInvoicePdfQuery request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var invoice = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .Include(i => i.Items)
            .FirstOrDefaultAsync(i => i.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.Id);

        var pdfBytes = pdfGenerator.GenerateInvoicePdf(invoice, tenant);
        return new PdfFileResult(pdfBytes, $"{invoice.InvoiceNumber}.pdf");
    }
}
