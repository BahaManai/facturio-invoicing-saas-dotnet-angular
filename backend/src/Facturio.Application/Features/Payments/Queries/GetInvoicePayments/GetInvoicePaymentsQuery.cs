using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Payments.Queries.GetInvoicePayments;

public sealed record GetInvoicePaymentsQuery(Guid InvoiceId) : IRequest<IReadOnlyList<PaymentDto>>;

public sealed class GetInvoicePaymentsQueryHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetInvoicePaymentsQuery, IReadOnlyList<PaymentDto>>
{
    public async Task<IReadOnlyList<PaymentDto>> Handle(
        GetInvoicePaymentsQuery request,
        CancellationToken cancellationToken)
    {
        var invoiceExists = await dbContext.Invoices
            .AsNoTracking()
            .AnyAsync(i => i.Id == request.InvoiceId, cancellationToken);

        if (!invoiceExists)
            throw new NotFoundException(nameof(Invoice), request.InvoiceId);

        var payments = await dbContext.Payments
            .AsNoTracking()
            .Include(p => p.Invoice)
            .Where(p => p.InvoiceId == request.InvoiceId)
            .OrderByDescending(p => p.PaymentDate)
            .ToListAsync(cancellationToken);

        return payments
            .OrderByDescending(p => p.PaymentDate)
            .ThenByDescending(p => p.CreatedAt)
            .Select(p => p.ToDto())
            .ToList();
    }
}
