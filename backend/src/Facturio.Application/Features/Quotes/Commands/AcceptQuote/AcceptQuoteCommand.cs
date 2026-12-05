using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.AcceptQuote;

public sealed record AcceptQuoteCommand(Guid Id, string? AcceptedByName = null) : IRequest<QuoteDto>;

public sealed class AcceptQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<AcceptQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(AcceptQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var quote = await dbContext.Quotes
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        quote.Accept(request.AcceptedByName, dateTimeProvider.UtcNow);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteAccepted",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, quote.AcceptedByName },
            cancellationToken);

        return quote.ToDto();
    }
}
