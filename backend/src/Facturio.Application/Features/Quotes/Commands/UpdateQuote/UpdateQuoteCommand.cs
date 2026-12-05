using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.UpdateQuote;

public sealed record UpdateQuoteCommand(
    Guid Id,
    Guid ClientId,
    DateOnly IssueDate,
    DateOnly ValidUntil,
    string Currency,
    string? Notes,
    string? TermsAndConditions,
    IReadOnlyList<DocumentLineInput> Items) : IRequest<QuoteDto>;

public sealed class UpdateQuoteCommandValidator : AbstractValidator<UpdateQuoteCommand>
{
    public UpdateQuoteCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.Currency).NotEmpty().Length(3);
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.TermsAndConditions).MaximumLength(2000);
        RuleFor(x => x.Items).NotEmpty().WithMessage("Un devis doit contenir au moins une ligne.");
        RuleForEach(x => x.Items).SetValidator(new DocumentLineInputValidator());
    }
}

public sealed class UpdateQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(UpdateQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var quote = await dbContext.Quotes
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.Id);

        var clientExists = await dbContext.Clients
            .AnyAsync(c => c.Id == request.ClientId, cancellationToken);
        if (!clientExists)
            throw new NotFoundException(nameof(Client), request.ClientId);

        var defaultVatRate = await dbContext.Tenants
            .AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.DefaultVatRate)
            .FirstAsync(cancellationToken);

        var catalogIds = request.Items
            .Where(i => i.CatalogItemId.HasValue)
            .Select(i => i.CatalogItemId!.Value)
            .Distinct()
            .ToList();

        var catalogLookup = catalogIds.Count == 0
            ? new Dictionary<Guid, CatalogItem>()
            : await dbContext.CatalogItems
                .AsNoTracking()
                .Where(c => catalogIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, cancellationToken);

        foreach (var catalogId in catalogIds)
        {
            if (!catalogLookup.ContainsKey(catalogId))
                throw new NotFoundException(nameof(CatalogItem), catalogId);
        }

        quote.UpdateDraft(
            request.ClientId,
            request.IssueDate,
            request.ValidUntil,
            request.Currency,
            request.Notes,
            request.TermsAndConditions);

        var newItems = request.Items.Select((line, index) =>
        {
            CatalogItem? catalogItem = line.CatalogItemId.HasValue ? catalogLookup[line.CatalogItemId.Value] : null;
            var description = !string.IsNullOrWhiteSpace(line.Description)
                ? line.Description
                : catalogItem?.Name ?? string.Empty;
            var unitPrice = line.UnitPrice ?? catalogItem?.UnitPrice ?? 0m;
            var vatRate = line.VatRate ?? catalogItem?.DefaultVatRate ?? defaultVatRate;
            var unit = !string.IsNullOrWhiteSpace(line.Unit)
                ? line.Unit
                : catalogItem?.Unit ?? "Unité";

            return QuoteItem.Create(
                tenantId,
                quote.Id,
                index + 1,
                description,
                line.Quantity,
                unitPrice,
                vatRate,
                line.DiscountRate,
                unit,
                catalogItem?.Id);
        }).ToList();

        dbContext.QuoteItems.RemoveRange(quote.Items);
        quote.ReplaceItems(newItems);
        dbContext.QuoteItems.AddRange(newItems);

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteUpdated",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, quote.TotalAmount },
            cancellationToken);

        var updated = await dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstAsync(q => q.Id == quote.Id, cancellationToken);

        return updated.ToDto();
    }
}
