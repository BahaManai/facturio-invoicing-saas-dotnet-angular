using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.RejectQuote;

public sealed record RejectQuoteCommand(Guid Id) : IRequest<QuoteDto>;

public sealed class RejectQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<RejectQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(RejectQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var quote = await dbContext.Quotes
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        quote.Reject();
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteRejected",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber },
            cancellationToken);

        return quote.ToDto();
    }
}
