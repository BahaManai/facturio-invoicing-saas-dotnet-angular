using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Quotes.Commands.ConvertQuoteToInvoice;

public sealed record ConvertQuoteToInvoiceCommand(
    Guid QuoteId,
    DateOnly? IssueDate = null,
    DateOnly? DueDate = null,
    decimal? StampDutyAmount = null,
    bool IssueImmediately = false,
    string? Notes = null) : IRequest<InvoiceDto>;

public sealed class ConvertQuoteToInvoiceCommandValidator : AbstractValidator<ConvertQuoteToInvoiceCommand>
{
    public ConvertQuoteToInvoiceCommandValidator()
    {
        RuleFor(x => x.QuoteId).NotEmpty();
        RuleFor(x => x.StampDutyAmount).GreaterThanOrEqualTo(0m).When(x => x.StampDutyAmount.HasValue);
        RuleFor(x => x.Notes).MaximumLength(2000);
    }
}

public sealed class ConvertQuoteToInvoiceCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDocumentNumberGenerator numberGenerator,
    IPublicTokenGenerator publicTokenGenerator,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<ConvertQuoteToInvoiceCommand, InvoiceDto>
{
    public async Task<InvoiceDto> Handle(
        ConvertQuoteToInvoiceCommand request,
        CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var quote = await dbContext.Quotes
            .Include(q => q.Client)
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == request.QuoteId, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), request.QuoteId);

        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var issueDate = request.IssueDate ?? today;
        var paymentTermsDays = quote.Client.DefaultPaymentTermsDays ?? tenant.DefaultPaymentTermsDays;
        var dueDate = request.DueDate ?? issueDate.AddDays(paymentTermsDays);
        var stampDuty = request.StampDutyAmount ?? tenant.StampDutyAmount;

        var invoice = Invoice.CreateFromQuote(quote, issueDate, dueDate, stampDuty, request.Notes);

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

        quote.MarkAsConverted(invoice.Id);

        dbContext.Invoices.Add(invoice);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "QuoteConvertedToInvoice",
            nameof(Invoice),
            invoice.Id,
            new
            {
                QuoteId = quote.Id,
                quote.QuoteNumber,
                invoice.InvoiceNumber,
                Status = invoice.Status.ToString(),
                invoice.TotalAmount
            },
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
