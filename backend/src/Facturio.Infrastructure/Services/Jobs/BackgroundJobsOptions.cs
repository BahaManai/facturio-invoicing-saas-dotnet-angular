namespace Facturio.Infrastructure.Services.Jobs;

public sealed class BackgroundJobsOptions
{
    public const string SectionName = "BackgroundJobs";

    public bool Enabled { get; init; } = true;
    public int InitialDelaySeconds { get; init; } = 30;
    public int OverdueScanIntervalMinutes { get; init; } = 1440;
}
