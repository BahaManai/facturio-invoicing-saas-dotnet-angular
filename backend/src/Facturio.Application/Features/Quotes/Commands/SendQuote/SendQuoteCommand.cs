using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.SendQuote;

public sealed record SendQuoteCommand(Guid Id) : IRequest<QuoteDto>;

public sealed class SendQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IPublicTokenGenerator publicTokenGenerator,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<SendQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(SendQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var quote = await dbContext.Quotes
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        var token = quote.PublicToken ?? publicTokenGenerator.Generate();
        var expiresAt = dateTimeProvider.UtcNow.AddDays(30);

        quote.MarkAsSent(token, expiresAt);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteSent",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, ClientEmail = quote.Client.Email },
            cancellationToken);

        return quote.ToDto();
    }
}
