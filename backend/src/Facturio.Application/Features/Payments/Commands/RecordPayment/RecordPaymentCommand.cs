using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Payments.Commands.RecordPayment;

public sealed record RecordPaymentCommand(
    Guid InvoiceId,
    decimal Amount,
    DateOnly? PaymentDate,
    PaymentMethod Method,
    string? Reference = null,
    string? Notes = null) : IRequest<PaymentDto>;

public sealed class RecordPaymentCommandValidator : AbstractValidator<RecordPaymentCommand>
{
    public RecordPaymentCommandValidator()
    {
        RuleFor(x => x.InvoiceId).NotEmpty();
        RuleFor(x => x.Amount).GreaterThan(0m).WithMessage("Le montant du paiement doit être strictement positif.");
        RuleFor(x => x.Method).IsInEnum();
        RuleFor(x => x.Reference).MaximumLength(150);
        RuleFor(x => x.Notes).MaximumLength(1000);
    }
}

public sealed class RecordPaymentCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<RecordPaymentCommand, PaymentDto>
{
    public async Task<PaymentDto> Handle(RecordPaymentCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var invoice = await dbContext.Invoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == request.InvoiceId, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), request.InvoiceId);

        var now = dateTimeProvider.UtcNow;
        var paymentDate = request.PaymentDate ?? DateOnly.FromDateTime(now.UtcDateTime);

        var payment = invoice.RecordPayment(
            request.Amount,
            paymentDate,
            request.Method,
            request.Reference,
            request.Notes,
            currentUserService.UserId,
            now);

        dbContext.Payments.Add(payment);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "PaymentRecorded",
            nameof(Payment),
            payment.Id,
            new
            {
                invoice.InvoiceNumber,
                payment.Amount,
                Method = payment.Method.ToString(),
                InvoiceStatus = invoice.Status.ToString(),
                invoice.AmountPaid,
                invoice.RemainingAmount
            },
            cancellationToken);

        return new PaymentDto(
            payment.Id,
            payment.InvoiceId,
            invoice.InvoiceNumber,
            payment.Amount,
            payment.PaymentDate,
            payment.Method,
            payment.Reference,
            payment.Notes,
            payment.RecordedByUserId,
            payment.CreatedAt);
    }
}
