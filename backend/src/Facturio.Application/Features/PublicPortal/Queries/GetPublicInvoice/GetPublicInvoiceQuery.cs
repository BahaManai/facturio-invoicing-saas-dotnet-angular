using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.PublicPortal.Dtos;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Queries.GetPublicInvoice;

public sealed record GetPublicInvoiceQuery(string Token) : IRequest<PublicInvoiceDto>;

public sealed class GetPublicInvoiceQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetPublicInvoiceQuery, PublicInvoiceDto>
{
    public async Task<PublicInvoiceDto> Handle(GetPublicInvoiceQuery request, CancellationToken cancellationToken)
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

        return invoice.ToPublicDto();
    }
}
