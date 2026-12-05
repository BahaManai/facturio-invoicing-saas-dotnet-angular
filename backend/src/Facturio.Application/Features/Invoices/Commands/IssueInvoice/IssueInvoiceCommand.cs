using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Invoices.Commands.IssueInvoice;

public sealed record IssueInvoiceCommand(Guid Id) : IRequest<InvoiceDto>;

public sealed class IssueInvoiceCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDocumentNumberGenerator numberGenerator,
    IPublicTokenGenerator publicTokenGenerator,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<IssueInvoiceCommand, InvoiceDto>
{
    public async Task<InvoiceDto> Handle(IssueInvoiceCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var invoice = await dbContext.Invoices
            .Include(i => i.Client)
            .Include(i => i.Items)
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.Id);

        if (invoice.Status != InvoiceStatus.Draft)
            throw new ConflictException($"Seule une facture en brouillon peut être émise (statut actuel : '{invoice.Status}').");

        if (invoice.Items.Count == 0)
            throw new DomainException("Impossible d'émettre une facture sans ligne.");

        var invoicePrefix = await dbContext.Tenants
            .AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.InvoicePrefix)
            .FirstAsync(cancellationToken);

        var officialNumber = await numberGenerator.GenerateNextAsync(
            tenantId,
            DocumentType.Invoice,
            invoicePrefix,
            invoice.IssueDate.Year,
            cancellationToken);

        var now = dateTimeProvider.UtcNow;
        invoice.Issue(officialNumber, publicTokenGenerator.Generate(), now);

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "InvoiceIssued",
            nameof(Invoice),
            invoice.Id,
            new { invoice.InvoiceNumber, invoice.TotalAmount, invoice.Currency, invoice.LockedAt },
            cancellationToken);

        return invoice.ToDto();
    }
}
