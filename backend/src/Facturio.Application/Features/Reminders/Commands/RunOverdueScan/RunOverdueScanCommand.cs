using Facturio.Application.Common.Interfaces;
using MediatR;

namespace Facturio.Application.Features.Reminders.Commands.RunOverdueScan;

public sealed record RunOverdueScanCommand : IRequest<OverdueScanSummary>;

public sealed class RunOverdueScanCommandHandler(
    ITenantContext tenantContext,
    IOverdueInvoiceScanner overdueScanner)
    : IRequestHandler<RunOverdueScanCommand, OverdueScanSummary>
{
    public Task<OverdueScanSummary> Handle(RunOverdueScanCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        return overdueScanner.ScanAsync(tenantId, cancellationToken);
    }
}
