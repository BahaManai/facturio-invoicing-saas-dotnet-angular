using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Queries.GetPublicQuotePdf;

public sealed record GetPublicQuotePdfQuery(string Token) : IRequest<PdfFileResult>;

public sealed class GetPublicQuotePdfQueryHandler(
    IApplicationDbContext dbContext,
    IPdfDocumentGenerator pdfGenerator)
    : IRequestHandler<GetPublicQuotePdfQuery, PdfFileResult>
{
    public async Task<PdfFileResult> Handle(GetPublicQuotePdfQuery request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Token))
            throw new NotFoundException("Devis public introuvable.");

        var token = request.Token.Trim();
        var quote = await dbContext.Quotes
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Include(q => q.Tenant)
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.PublicToken == token && q.Tenant.IsActive, cancellationToken)
            ?? throw new NotFoundException("Ce lien de devis est invalide ou n'existe plus.");

        var pdfBytes = pdfGenerator.GenerateQuotePdf(quote, quote.Tenant);
        return new PdfFileResult(pdfBytes, $"{quote.QuoteNumber}.pdf");
    }
}
