using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.PublicPortal.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Queries.GetPublicQuote;

public sealed record GetPublicQuoteQuery(string Token) : IRequest<PublicQuoteDto>;

public sealed class GetPublicQuoteQueryHandler(
    IApplicationDbContext dbContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<GetPublicQuoteQuery, PublicQuoteDto>
{
    public async Task<PublicQuoteDto> Handle(GetPublicQuoteQuery request, CancellationToken cancellationToken)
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

        return quote.ToPublicDto(dateTimeProvider.UtcNow);
    }
}
