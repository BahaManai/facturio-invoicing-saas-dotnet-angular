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

public interface IAiService
{
    Task<GeneratedReminderResult> GenerateReminderDraftAsync(
        ReminderGenerationContext context,
        CancellationToken cancellationToken = default);
}
