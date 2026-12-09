using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Accounting.Dtos;
using Facturio.Domain.Common;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Accounting.Queries.GetVatSummary;

public sealed record GetVatSummaryQuery(
    DateOnly? FromDate = null,
    DateOnly? ToDate = null) : IRequest<VatSummaryDto>;

public sealed class GetVatSummaryQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<GetVatSummaryQuery, VatSummaryDto>
{
    public async Task<VatSummaryDto> Handle(GetVatSummaryQuery request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);

        var fromDate = request.FromDate ?? new DateOnly(today.Year, today.Month, 1);
        var toDate = request.ToDate ?? today;

        if (fromDate > toDate)
            throw new DomainException("La date de début doit être antérieure ou égale à la date de fin.");

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var invoices = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Items)
            .Where(i => i.Status != InvoiceStatus.Draft &&
                        i.Status != InvoiceStatus.Cancelled &&
                        i.IssueDate >= fromDate &&
                        i.IssueDate <= toDate)
            .ToListAsync(cancellationToken);

        var paymentsInPeriod = await dbContext.Payments
            .AsNoTracking()
            .Include(p => p.Invoice)
            .Where(p => p.PaymentDate >= fromDate &&
                        p.PaymentDate <= toDate &&
                        p.Invoice.Status != InvoiceStatus.Cancelled)
            .ToListAsync(cancellationToken);

        var byVatRate = invoices
            .SelectMany(i => i.Items)
            .GroupBy(item => item.VatRate)
            .OrderBy(g => g.Key)
            .Select(g => new VatRateBreakdownDto(
                VatRate: g.Key,
                TaxableBaseHt: FinancialCalculator.RoundMoney(g.Sum(x => x.LineSubtotal)),
                VatAmount: FinancialCalculator.RoundMoney(g.Sum(x => x.LineVatAmount)),
                TotalTtc: FinancialCalculator.RoundMoney(g.Sum(x => x.LineTotal)),
                LineCount: g.Count()))
            .ToList();

        return new VatSummaryDto(
            FromDate: fromDate,
            ToDate: toDate,
            Currency: tenant.DefaultCurrency,
            InvoicesCount: invoices.Count,
            TotalHt: FinancialCalculator.RoundMoney(invoices.Sum(i => i.SubtotalAmount)),
            TotalDiscount: FinancialCalculator.RoundMoney(invoices.Sum(i => i.DiscountAmount)),
            TotalVat: FinancialCalculator.RoundMoney(invoices.Sum(i => i.VatAmount)),
            TotalStampDuty: FinancialCalculator.RoundMoney(invoices.Sum(i => i.StampDutyAmount)),
            TotalTtc: FinancialCalculator.RoundMoney(invoices.Sum(i => i.TotalAmount)),
            TotalCollectedInPeriod: FinancialCalculator.RoundMoney(paymentsInPeriod.Sum(p => p.Amount)),
            ByVatRate: byVatRate);
    }
}
