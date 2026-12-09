using Facturio.Domain.Enums;

namespace Facturio.Application.Common.Interfaces;

public sealed record ReminderGenerationContext(
    string CompanyName,
    string ClientName,
    string InvoiceNumber,
    string Currency,
    decimal TotalAmount,
    decimal RemainingAmount,
    DateOnly DueDate,
    int DaysOverdue,
    ReminderLevel Level,
    string? PublicInvoiceUrl = null);

public sealed record GeneratedReminderResult(
    string Subject,
    string Content,
    bool IsAiGenerated,
    string ProviderUsed);

public sealed record TreasuryUrgentInvoiceItem(
    Guid InvoiceId,
    string InvoiceNumber,
    string ClientName,
    decimal RemainingAmount,
    int DaysOverdue);

public sealed record TreasuryAnalysisContext(
    string CompanyName,
    string Currency,
    decimal TotalInvoiced,
    decimal TotalCollected,
    decimal TotalOutstanding,
    decimal TotalOverdueAmount,
    int OverdueInvoicesCount,
    int PendingReminderDraftsCount,
    int SentQuotesCount,
    int AcceptedQuotesCount,
    decimal QuoteConversionRatePercent,
    IReadOnlyList<TreasuryUrgentInvoiceItem> UrgentOverdueInvoices);

public sealed record TreasuryActionItem(
    string Title,
    string Description,
    string Priority,
    string TargetRoute);

public sealed record TreasuryAnalysisResult(
    int HealthScore,
    string HealthLabel,
    string Summary,
    IReadOnlyList<string> KeyInsights,
    IReadOnlyList<TreasuryActionItem> PriorityActions,
    bool IsAiGenerated,
    string ProviderUsed);

public interface IAiService
{
    Task<GeneratedReminderResult> GenerateReminderDraftAsync(
        ReminderGenerationContext context,
        CancellationToken cancellationToken = default);

    Task<TreasuryAnalysisResult> GenerateTreasuryAnalysisAsync(
        TreasuryAnalysisContext context,
        CancellationToken cancellationToken = default);
}
