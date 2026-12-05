using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Queries.GetQuotePdf;

public sealed record GetQuotePdfQuery(Guid Id) : IRequest<PdfFileResult>;

public sealed class GetQuotePdfQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IPdfDocumentGenerator pdfGenerator)
    : IRequestHandler<GetQuotePdfQuery, PdfFileResult>
{
    public async Task<PdfFileResult> Handle(GetQuotePdfQuery request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var quote = await dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        var pdfBytes = pdfGenerator.GenerateQuotePdf(quote, tenant);
        return new PdfFileResult(pdfBytes, $"{quote.QuoteNumber}.pdf");
    }
}
