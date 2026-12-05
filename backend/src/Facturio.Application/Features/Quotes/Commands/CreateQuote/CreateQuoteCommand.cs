using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.CreateQuote;

public sealed record CreateQuoteCommand(
    Guid ClientId,
    DateOnly? IssueDate,
    DateOnly? ValidUntil,
    string? Currency,
    string? Notes,
    string? TermsAndConditions,
    IReadOnlyList<DocumentLineInput> Items) : IRequest<QuoteDto>;

public sealed class CreateQuoteCommandValidator : AbstractValidator<CreateQuoteCommand>
{
    public CreateQuoteCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty().WithMessage("Le client est requis.");
        RuleFor(x => x.Currency).Length(3).When(x => !string.IsNullOrWhiteSpace(x.Currency));
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.TermsAndConditions).MaximumLength(2000);
        RuleFor(x => x.Items).NotEmpty().WithMessage("Un devis doit contenir au moins une ligne.");
        RuleForEach(x => x.Items).SetValidator(new DocumentLineInputValidator());
    }
}

public sealed class CreateQuoteCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDocumentNumberGenerator numberGenerator,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<CreateQuoteCommand, QuoteDto>
{
    public async Task<QuoteDto> Handle(CreateQuoteCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var client = await dbContext.Clients
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.ClientId, cancellationToken)
            ?? throw new NotFoundException(nameof(Client), request.ClientId);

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

        var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);
        var issueDate = request.IssueDate ?? today;
        var validUntil = request.ValidUntil ?? issueDate.AddDays(30);
        var currency = string.IsNullOrWhiteSpace(request.Currency) ? tenant.DefaultCurrency : request.Currency;

        var quoteNumber = await numberGenerator.GenerateNextAsync(
            tenantId,
            DocumentType.Quote,
            tenant.QuotePrefix,
            issueDate.Year,
            cancellationToken);

        var quote = Quote.Create(
            tenantId,
            client.Id,
            quoteNumber,
            issueDate,
            validUntil,
            currency,
            request.Notes,
            request.TermsAndConditions);

        var quoteItems = request.Items.Select((line, index) =>
        {
            CatalogItem? catalogItem = line.CatalogItemId.HasValue ? catalogLookup[line.CatalogItemId.Value] : null;
            var description = !string.IsNullOrWhiteSpace(line.Description)
                ? line.Description
                : catalogItem?.Name ?? string.Empty;
            var unitPrice = line.UnitPrice ?? catalogItem?.UnitPrice ?? 0m;
            var vatRate = line.VatRate ?? catalogItem?.DefaultVatRate ?? tenant.DefaultVatRate;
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

        quote.ReplaceItems(quoteItems);

        dbContext.Quotes.Add(quote);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteCreated",
            nameof(Quote),
            quote.Id,
            new { quote.QuoteNumber, client.CompanyName, quote.TotalAmount, quote.Currency },
            cancellationToken);

        var created = await dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstAsync(q => q.Id == quote.Id, cancellationToken);

        return created.ToDto();
    }
}
