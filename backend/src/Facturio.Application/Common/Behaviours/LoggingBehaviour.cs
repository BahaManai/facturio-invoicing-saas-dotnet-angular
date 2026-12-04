using System.Diagnostics;
using Facturio.Application.Common.Interfaces;
using MediatR;
using Microsoft.Extensions.Logging;

namespace Facturio.Application.Common.Behaviours;

public sealed class LoggingBehaviour<TRequest, TResponse>(
    ILogger<LoggingBehaviour<TRequest, TResponse>> logger,
    ICurrentUserService currentUserService)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : notnull
{
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var requestName = typeof(TRequest).Name;
        var stopwatch = Stopwatch.StartNew();

        logger.LogInformation(
            "Handling {RequestName} (TenantId={TenantId}, UserId={UserId})",
            requestName,
            currentUserService.TenantId,
            currentUserService.UserId);

        var response = await next();

        stopwatch.Stop();
        logger.LogInformation(
            "Handled {RequestName} in {ElapsedMs} ms",
            requestName,
            stopwatch.ElapsedMilliseconds);

        return response;
    }
}
