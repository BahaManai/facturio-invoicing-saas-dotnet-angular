using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.PublicPortal.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.PublicPortal.Commands.RespondToPublicQuote;

public sealed record RespondToPublicQuoteCommand(
    string Token,
    bool Accept,
    string? ClientName = null) : IRequest<PublicQuoteDto>;

public sealed class RespondToPublicQuoteCommandValidator : AbstractValidator<RespondToPublicQuoteCommand>
{
    public RespondToPublicQuoteCommandValidator()
    {
        RuleFor(x => x.Token).NotEmpty();
        RuleFor(x => x.ClientName).MaximumLength(150);
    }
}

public sealed class RespondToPublicQuoteCommandHandler(
    IApplicationDbContext dbContext,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService,
    ITenantNotificationService tenantNotificationService)
    : IRequestHandler<RespondToPublicQuoteCommand, PublicQuoteDto>
{
    public async Task<PublicQuoteDto> Handle(
        RespondToPublicQuoteCommand request,
        CancellationToken cancellationToken)
    {
        var token = request.Token.Trim();
        var quote = await dbContext.Quotes
            .IgnoreQueryFilters()
            .Include(q => q.Tenant)
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.PublicToken == token && q.Tenant.IsActive, cancellationToken)
            ?? throw new NotFoundException("Ce lien de devis est invalide ou n'existe plus.");

        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        if ((quote.PublicTokenExpiresAt.HasValue && quote.PublicTokenExpiresAt.Value <= now) || quote.ValidUntil < today)
            throw new ConflictException("Ce devis a expiré et ne peut plus être validé en ligne.");

        var responderName = string.IsNullOrWhiteSpace(request.ClientName)
            ? quote.Client.ContactName ?? quote.Client.CompanyName
            : request.ClientName.Trim();

        if (request.Accept)
            quote.Accept(responderName, now);
        else
            quote.Reject();

        await dbContext.SaveChangesAsync(cancellationToken);

        var action = request.Accept ? "QuoteAcceptedViaPortal" : "QuoteRejectedViaPortal";
        await auditService.LogAsync(
            quote.TenantId,
            userId: null,
            action,
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, Responder = responderName },
            cancellationToken);

        await tenantNotificationService.NotifyTenantAsync(
            quote.TenantId,
            new TenantNotificationEvent(
                Type: request.Accept ? "QuoteAccepted" : "QuoteRejected",
                Title: request.Accept ? $"Devis {quote.QuoteNumber} accepté !" : $"Devis {quote.QuoteNumber} refusé",
                Message: request.Accept
                    ? $"{responderName} ({quote.Client.CompanyName}) a accepté le devis {quote.QuoteNumber} ({quote.TotalAmount:N3} {quote.Currency}) via le portail client."
                    : $"{responderName} ({quote.Client.CompanyName}) a refusé le devis {quote.QuoteNumber} via le portail client.",
                EntityId: quote.Id,
                OccurredAt: now),
            cancellationToken);

        return quote.ToPublicDto(now);
    }
}
