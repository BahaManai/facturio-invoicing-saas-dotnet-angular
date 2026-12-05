using Facturio.Application.Common.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Facturio.Infrastructure.Services.Jobs;

public sealed class OverdueDetectionBackgroundService(
    IServiceScopeFactory scopeFactory,
    IOptions<BackgroundJobsOptions> options,
    ILogger<OverdueDetectionBackgroundService> logger)
    : BackgroundService
{
    private readonly BackgroundJobsOptions _options = options.Value;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.Enabled)
        {
            logger.LogInformation("OverdueDetectionBackgroundService is disabled via configuration.");
            return;
        }

        var initialDelay = TimeSpan.FromSeconds(Math.Max(1, _options.InitialDelaySeconds));
        var interval = TimeSpan.FromMinutes(Math.Max(1, _options.OverdueScanIntervalMinutes));

        try
        {
            await Task.Delay(initialDelay, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        await RunScanSafelyAsync(stoppingToken);

        using var timer = new PeriodicTimer(interval);
        while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RunScanSafelyAsync(stoppingToken);
        }
    }

    private async Task RunScanSafelyAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var scanner = scope.ServiceProvider.GetRequiredService<IOverdueInvoiceScanner>();
            await scanner.ScanAsync(tenantIdFilter: null, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            // Arrêt normal du serveur
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unhandled error while executing OverdueDetectionBackgroundService.");
        }
    }
}
