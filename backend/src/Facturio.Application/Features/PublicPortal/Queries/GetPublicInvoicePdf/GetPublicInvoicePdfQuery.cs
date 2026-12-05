using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Queries.GetPublicInvoicePdf;

public sealed record GetPublicInvoicePdfQuery(string Token) : IRequest<PdfFileResult>;

public sealed class GetPublicInvoicePdfQueryHandler(
    IApplicationDbContext dbContext,
    IPdfDocumentGenerator pdfGenerator)
    : IRequestHandler<GetPublicInvoicePdfQuery, PdfFileResult>
{
    public async Task<PdfFileResult> Handle(GetPublicInvoicePdfQuery request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Token))
            throw new NotFoundException("Facture publique introuvable.");

        var token = request.Token.Trim();
        var invoice = await dbContext.Invoices
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Include(i => i.Tenant)
            .Include(i => i.Client)
            .Include(i => i.Items)
            .FirstOrDefaultAsync(
                i => i.PublicToken == token && i.Tenant.IsActive && i.Status != InvoiceStatus.Draft,
                cancellationToken)
            ?? throw new NotFoundException("Ce lien de facture est invalide ou n'existe plus.");

        var pdfBytes = pdfGenerator.GenerateInvoicePdf(invoice, invoice.Tenant);
        return new PdfFileResult(pdfBytes, $"{invoice.InvoiceNumber}.pdf");
    }
}
