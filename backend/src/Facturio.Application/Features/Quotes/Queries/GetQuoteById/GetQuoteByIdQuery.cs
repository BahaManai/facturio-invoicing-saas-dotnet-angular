using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Queries.GetQuoteById;

public sealed record GetQuoteByIdQuery(Guid Id) : IRequest<QuoteDto>;

public sealed class GetQuoteByIdQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetQuoteByIdQuery, QuoteDto>
{
    public async Task<QuoteDto> Handle(GetQuoteByIdQuery request, CancellationToken cancellationToken)
    {
        var quote = await dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        return quote.ToDto();
    }
}
