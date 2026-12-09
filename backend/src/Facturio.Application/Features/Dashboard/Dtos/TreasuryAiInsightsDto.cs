using Facturio.Application.Common.Interfaces;

namespace Facturio.Application.Features.Dashboard.Dtos;

public sealed record TreasuryAiInsightsDto(
    int HealthScore,
    string HealthLabel,
    string Summary,
    IReadOnlyList<string> KeyInsights,
    IReadOnlyList<TreasuryActionItem> PriorityActions,
    bool IsAiGenerated,
    string ProviderUsed,
    DateTimeOffset GeneratedAt);
