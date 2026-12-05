using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Commands.CreateInvoice;

public sealed record CreateInvoiceCommand(
    Guid ClientId,
    DateOnly? IssueDate,
    DateOnly? DueDate,
    string? Currency,
    decimal? StampDutyAmount,
    string? Notes,
    bool IssueImmediately,
    IReadOnlyList<DocumentLineInput> Items) : IRequest<InvoiceDto>;

public sealed class CreateInvoiceCommandValidator : AbstractValidator<CreateInvoiceCommand>
{
    public CreateInvoiceCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty().WithMessage("Le client est requis.");
        RuleFor(x => x.Currency).Length(3).When(x => !string.IsNullOrWhiteSpace(x.Currency));
        RuleFor(x => x.StampDutyAmount).GreaterThanOrEqualTo(0m).When(x => x.StampDutyAmount.HasValue);
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.Items).NotEmpty().WithMessage("Une facture doit contenir au moins une ligne.");
        RuleForEach(x => x.Items).SetValidator(new DocumentLineInputValidator());
    }
}

public sealed class CreateInvoiceCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDocumentNumberGenerator numberGenerator,
    IPublicTokenGenerator publicTokenGenerator,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<CreateInvoiceCommand, InvoiceDto>
{
    public async Task<InvoiceDto> Handle(CreateInvoiceCommand request, CancellationToken cancellationToken)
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

        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var issueDate = request.IssueDate ?? today;
        var paymentTerms = client.DefaultPaymentTermsDays ?? tenant.DefaultPaymentTermsDays;
        var dueDate = request.DueDate ?? issueDate.AddDays(paymentTerms);
        var currency = string.IsNullOrWhiteSpace(request.Currency) ? tenant.DefaultCurrency : request.Currency;
        var stampDuty = request.StampDutyAmount ?? tenant.StampDutyAmount;

        var invoice = Invoice.CreateDraft(
            tenantId,
            client.Id,
            issueDate,
            dueDate,
            currency,
            stampDuty,
            request.Notes);

        var invoiceItems = request.Items.Select((line, index) =>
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

            return InvoiceItem.Create(
                tenantId,
                invoice.Id,
                index + 1,
                description,
                line.Quantity,
                unitPrice,
                vatRate,
                line.DiscountRate,
                unit,
                catalogItem?.Id);
        }).ToList();

        invoice.ReplaceItems(invoiceItems);

        if (request.IssueImmediately)
        {
            var officialNumber = await numberGenerator.GenerateNextAsync(
                tenantId,
                DocumentType.Invoice,
                tenant.InvoicePrefix,
                issueDate.Year,
                cancellationToken);

            invoice.Issue(officialNumber, publicTokenGenerator.Generate(), now);
        }

        dbContext.Invoices.Add(invoice);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            request.IssueImmediately ? "InvoiceCreatedAndIssued" : "InvoiceDraftCreated",
            nameof(Invoice),
            invoice.Id,
            new { invoice.InvoiceNumber, client.CompanyName, invoice.TotalAmount, invoice.Currency },
            cancellationToken);

        var created = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .Include(i => i.Items)
            .Include(i => i.Payments)
            .FirstAsync(i => i.Id == invoice.Id, cancellationToken);

        return created.ToDto();
    }
}
