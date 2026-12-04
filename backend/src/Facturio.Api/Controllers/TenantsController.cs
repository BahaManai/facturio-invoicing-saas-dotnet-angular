using Facturio.Application.Features.Tenants.Commands.UpdateCurrentTenant;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Application.Features.Tenants.Queries.GetCurrentTenant;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/tenants")]
public sealed class TenantsController(ISender sender) : ControllerBase
{
    [HttpGet("current")]
    [ProducesResponseType(typeof(TenantDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<TenantDto>> GetCurrent(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetCurrentTenantQuery(), cancellationToken);
        return Ok(result);
    }

    [HttpPut("current")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [ProducesResponseType(typeof(TenantDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TenantDto>> UpdateCurrent(
        [FromBody] UpdateCurrentTenantCommand command,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return Ok(result);
    }
}
