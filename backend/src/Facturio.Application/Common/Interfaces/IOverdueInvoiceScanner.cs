namespace Facturio.Application.Common.Interfaces;

public sealed record OverdueScanSummary(
    int InvoicesMarkedOverdue,
    int RemindersDrafted,
    int QuotesMarkedExpired,
    DateOnly ScanDate);

public interface IOverdueInvoiceScanner
{
    Task<OverdueScanSummary> ScanAsync(
        Guid? tenantIdFilter = null,
        CancellationToken cancellationToken = default);
}
