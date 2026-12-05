using Facturio.Application.Features.Invoices.Dtos;

namespace Facturio.Application.Features.Dashboard.Dtos;

public sealed record MonthlyRevenuePointDto(
    int Year,
    int Month,
    string Label,
    decimal InvoicedAmount,
    decimal CollectedAmount);

public sealed record DashboardMetricsDto(
    string Currency,
    decimal TotalInvoiced,
    decimal TotalCollected,
    decimal TotalOutstanding,
    decimal TotalOverdueAmount,
    int ClientsCount,
    int CatalogItemsCount,
    int DraftQuotesCount,
    int SentQuotesCount,
    int AcceptedQuotesCount,
    int ConvertedQuotesCount,
    decimal QuoteConversionRatePercent,
    int DraftInvoicesCount,
    int IssuedInvoicesCount,
    int PartiallyPaidInvoicesCount,
    int OverdueInvoicesCount,
    int PaidInvoicesCount,
    int PendingReminderDraftsCount,
    int SentRemindersCount,
    IReadOnlyList<MonthlyRevenuePointDto> MonthlyRevenue,
    IReadOnlyList<InvoiceSummaryDto> RecentInvoices,
    IReadOnlyList<InvoiceSummaryDto> UrgentOverdueInvoices);
