using Facturio.Application.Features.Dashboard.Commands.AnalyzeDashboardTreasury;
using Facturio.Application.Features.Dashboard.Dtos;
using Facturio.Application.Features.Dashboard.Queries.GetDashboardMetrics;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/dashboard")]
public sealed class DashboardController(ISender sender) : ControllerBase
{
    [HttpGet("metrics")]
    [ProducesResponseType(typeof(DashboardMetricsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardMetricsDto>> GetMetrics(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetDashboardMetricsQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpPost("ai-insights")]
    [ProducesResponseType(typeof(TreasuryAiInsightsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TreasuryAiInsightsDto>> AnalyzeTreasury(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new AnalyzeDashboardTreasuryCommand(), cancellationToken);
        return Ok(result);
    }
}
