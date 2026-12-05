using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Commands.UpdateInvoice;

public sealed record UpdateInvoiceCommand(
    Guid Id,
    Guid ClientId,
    DateOnly IssueDate,
    DateOnly DueDate,
    string Currency,
    decimal StampDutyAmount,
    string? Notes,
    IReadOnlyList<DocumentLineInput> Items) : IRequest<InvoiceDto>;

public sealed class UpdateInvoiceCommandValidator : AbstractValidator<UpdateInvoiceCommand>
{
    public UpdateInvoiceCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.Currency).NotEmpty().Length(3);
        RuleFor(x => x.StampDutyAmount).GreaterThanOrEqualTo(0m);
        RuleFor(x => x.Notes).MaximumLength(2000);
        RuleFor(x => x.Items).NotEmpty().WithMessage("Une facture doit contenir au moins une ligne.");
        RuleForEach(x => x.Items).SetValidator(new DocumentLineInputValidator());
    }
}

public sealed class UpdateInvoiceCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateInvoiceCommand, InvoiceDto>
{
    public async Task<InvoiceDto> Handle(UpdateInvoiceCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var invoice = await dbContext.Invoices
            .Include(i => i.Items)
            .FirstOrDefaultAsync(i => i.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.Id);

        // Vérifier l'immutabilité avant même toute autre requête
        if (invoice.IsLocked)
            throw new ConflictException("Cette facture est verrouillée comptablement et ne peut plus être modifiée.");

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

        invoice.UpdateDraft(
            request.ClientId,
            request.IssueDate,
            request.DueDate,
            request.Currency,
            request.StampDutyAmount,
            request.Notes);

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

        dbContext.InvoiceItems.RemoveRange(invoice.Items);
        invoice.ReplaceItems(newItems);
        dbContext.InvoiceItems.AddRange(newItems);

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "InvoiceDraftUpdated",
            nameof(Invoice),
            invoice.Id,
            new { invoice.InvoiceNumber, invoice.TotalAmount },
            cancellationToken);

        var updated = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .Include(i => i.Items)
            .Include(i => i.Payments)
            .FirstAsync(i => i.Id == invoice.Id, cancellationToken);

        return updated.ToDto();
    }
}
