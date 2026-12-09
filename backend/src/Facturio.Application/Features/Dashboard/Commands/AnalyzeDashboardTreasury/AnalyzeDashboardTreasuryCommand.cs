using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Dashboard.Dtos;
using Facturio.Domain.Common;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Dashboard.Commands.AnalyzeDashboardTreasury;

public sealed record AnalyzeDashboardTreasuryCommand : IRequest<TreasuryAiInsightsDto>;

public sealed class AnalyzeDashboardTreasuryCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAiService aiService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<AnalyzeDashboardTreasuryCommand, TreasuryAiInsightsDto>
{
    public async Task<TreasuryAiInsightsDto> Handle(
        AnalyzeDashboardTreasuryCommand request,
        CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        var tenant = await dbContext.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var quoteStatuses = await dbContext.Quotes
            .AsNoTracking()
            .Select(q => q.Status)
            .ToListAsync(cancellationToken);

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
            .Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled)
            .ToListAsync(cancellationToken);

        var totalInvoiced = FinancialCalculator.RoundMoney(invoices.Sum(i => i.TotalAmount));
        var totalCollected = FinancialCalculator.RoundMoney(invoices.Sum(i => i.AmountPaid));
        var totalOutstanding = FinancialCalculator.RoundMoney(
            invoices
                .Where(i => i.Status is InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid or InvoiceStatus.Overdue)
                .Sum(i => i.RemainingAmount));

        var overdueInvoices = invoices
            .Where(i => i.Status == InvoiceStatus.Overdue ||
                        ((i.Status is InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid) && i.DueDate < today))
            .OrderByDescending(i => i.RemainingAmount)
            .ThenBy(i => i.DueDate)
            .ToList();

        var totalOverdueAmount = FinancialCalculator.RoundMoney(overdueInvoices.Sum(i => i.RemainingAmount));

        var pendingReminderDrafts = await dbContext.Reminders
            .AsNoTracking()
            .CountAsync(r => r.Status == ReminderStatus.Draft, cancellationToken);

        var urgentItems = overdueInvoices
            .Take(5)
            .Select(i => new TreasuryUrgentInvoiceItem(
                i.Id,
                i.InvoiceNumber,
                i.Client.CompanyName,
                i.RemainingAmount,
                Math.Max(1, today.DayNumber - i.DueDate.DayNumber)))
            .ToList();

        var context = new TreasuryAnalysisContext(
            CompanyName: tenant.Name,
            Currency: tenant.DefaultCurrency,
            TotalInvoiced: totalInvoiced,
            TotalCollected: totalCollected,
            TotalOutstanding: totalOutstanding,
            TotalOverdueAmount: totalOverdueAmount,
            OverdueInvoicesCount: overdueInvoices.Count,
            PendingReminderDraftsCount: pendingReminderDrafts,
            SentQuotesCount: sentQuotes,
            AcceptedQuotesCount: acceptedQuotes,
            QuoteConversionRatePercent: conversionRate,
            UrgentOverdueInvoices: urgentItems);

        var analysis = await aiService.GenerateTreasuryAnalysisAsync(context, cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "TreasuryAiAnalyzed",
            nameof(Tenant),
            tenantId,
            new
            {
                analysis.HealthScore,
                analysis.HealthLabel,
                analysis.IsAiGenerated,
                analysis.ProviderUsed
            },
            cancellationToken);

        return new TreasuryAiInsightsDto(
            HealthScore: analysis.HealthScore,
            HealthLabel: analysis.HealthLabel,
            Summary: analysis.Summary,
            KeyInsights: analysis.KeyInsights,
            PriorityActions: analysis.PriorityActions,
            IsAiGenerated: analysis.IsAiGenerated,
            ProviderUsed: analysis.ProviderUsed,
            GeneratedAt: now);
    }
}
