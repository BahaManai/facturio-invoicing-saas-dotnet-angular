using System.Globalization;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Dashboard.Dtos;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Domain.Common;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Dashboard.Queries.GetDashboardMetrics;

public sealed record GetDashboardMetricsQuery : IRequest<DashboardMetricsDto>;

public sealed class GetDashboardMetricsQueryHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<GetDashboardMetricsQuery, DashboardMetricsDto>
{
    private static readonly CultureInfo FrenchCulture = CultureInfo.GetCultureInfo("fr-FR");

    public async Task<DashboardMetricsDto> Handle(
        GetDashboardMetricsQuery request,
        CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var today = DateOnly.FromDateTime(dateTimeProvider.UtcNow.UtcDateTime);

        var clientsCount = await dbContext.Clients.AsNoTracking().CountAsync(cancellationToken);
        var catalogItemsCount = await dbContext.CatalogItems.AsNoTracking().CountAsync(cancellationToken);

        var quoteStatuses = await dbContext.Quotes
            .AsNoTracking()
            .Select(q => q.Status)
            .ToListAsync(cancellationToken);

        var draftQuotes = quoteStatuses.Count(s => s == QuoteStatus.Draft);
        var sentQuotes = quoteStatuses.Count(s => s == QuoteStatus.Sent);
        var acceptedQuotes = quoteStatuses.Count(s => s == QuoteStatus.Accepted);
        var convertedQuotes = quoteStatuses.Count(s => s == QuoteStatus.Converted);

        var finalizedOrSentQuotes = quoteStatuses.Count(s => s != QuoteStatus.Draft);
        var conversionRate = finalizedOrSentQuotes == 0
            ? 0m
            : Math.Round((acceptedQuotes + convertedQuotes) * 100m / finalizedOrSentQuotes, 1, MidpointRounding.AwayFromZero);

        var invoices = await dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.Client)
            .ToListAsync(cancellationToken);

        var activeBillable = invoices
            .Where(i => i.Status is not (InvoiceStatus.Draft or InvoiceStatus.Cancelled))
            .ToList();

        var totalInvoiced = FinancialCalculator.RoundMoney(activeBillable.Sum(i => i.TotalAmount));
        var totalCollected = FinancialCalculator.RoundMoney(activeBillable.Sum(i => i.AmountPaid));
        var totalOutstanding = FinancialCalculator.RoundMoney(
            activeBillable
                .Where(i => i.Status is InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid or InvoiceStatus.Overdue)
                .Sum(i => i.RemainingAmount));

        var overdueList = activeBillable
            .Where(i => i.Status == InvoiceStatus.Overdue ||
                        ((i.Status is InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid) && i.DueDate < today))
            .ToList();

        var totalOverdueAmount = FinancialCalculator.RoundMoney(overdueList.Sum(i => i.RemainingAmount));

        var reminderStatuses = await dbContext.Reminders
            .AsNoTracking()
            .Select(r => r.Status)
            .ToListAsync(cancellationToken);

        // Série mensuelle des 6 derniers mois
        var sixMonthsStart = new DateOnly(today.Year, today.Month, 1).AddMonths(-5);
        var paymentsWindow = await dbContext.Payments
            .AsNoTracking()
            .Where(p => p.PaymentDate >= sixMonthsStart)
            .Select(p => new { p.PaymentDate, p.Amount })
            .ToListAsync(cancellationToken);

        var monthlyPoints = new List<MonthlyRevenuePointDto>(6);
        for (var offset = 0; offset < 6; offset++)
        {
            var monthDate = sixMonthsStart.AddMonths(offset);
            var invoicedMonth = FinancialCalculator.RoundMoney(
                activeBillable
                    .Where(i => i.IssueDate.Year == monthDate.Year && i.IssueDate.Month == monthDate.Month)
                    .Sum(i => i.TotalAmount));

            var collectedMonth = FinancialCalculator.RoundMoney(
                paymentsWindow
                    .Where(p => p.PaymentDate.Year == monthDate.Year && p.PaymentDate.Month == monthDate.Month)
                    .Sum(p => p.Amount));

            var label = monthDate.ToString("MMM yyyy", FrenchCulture);
            monthlyPoints.Add(new MonthlyRevenuePointDto(
                monthDate.Year,
                monthDate.Month,
                label,
                invoicedMonth,
                collectedMonth));
        }

        var recentInvoices = invoices
            .OrderByDescending(i => i.IssueDate)
            .ThenByDescending(i => i.CreatedAt)
            .Take(5)
            .Select(i => i.ToSummaryDto())
            .ToList();

        var urgentOverdue = overdueList
            .OrderBy(i => i.DueDate)
            .Take(5)
            .Select(i => i.ToSummaryDto())
            .ToList();

        return new DashboardMetricsDto(
            Currency: tenant.DefaultCurrency,
            TotalInvoiced: totalInvoiced,
            TotalCollected: totalCollected,
            TotalOutstanding: totalOutstanding,
            TotalOverdueAmount: totalOverdueAmount,
            ClientsCount: clientsCount,
            CatalogItemsCount: catalogItemsCount,
            DraftQuotesCount: draftQuotes,
            SentQuotesCount: sentQuotes,
            AcceptedQuotesCount: acceptedQuotes,
            ConvertedQuotesCount: convertedQuotes,
            QuoteConversionRatePercent: conversionRate,
            DraftInvoicesCount: invoices.Count(i => i.Status == InvoiceStatus.Draft),
            IssuedInvoicesCount: invoices.Count(i => i.Status == InvoiceStatus.Issued),
            PartiallyPaidInvoicesCount: invoices.Count(i => i.Status == InvoiceStatus.PartiallyPaid),
            OverdueInvoicesCount: overdueList.Count,
            PaidInvoicesCount: invoices.Count(i => i.Status == InvoiceStatus.Paid),
            PendingReminderDraftsCount: reminderStatuses.Count(s => s == ReminderStatus.Draft),
            SentRemindersCount: reminderStatuses.Count(s => s == ReminderStatus.Sent),
            MonthlyRevenue: monthlyPoints,
            RecentInvoices: recentInvoices,
            UrgentOverdueInvoices: urgentOverdue);
    }
}
