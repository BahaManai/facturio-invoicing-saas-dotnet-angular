using Facturio.Application.Common.Models;
using Facturio.Application.Features.AuditLogs.Dtos;
using Facturio.Application.Features.AuditLogs.Queries.GetAuditLogs;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize(Roles = nameof(UserRole.TenantAdmin))]
[Route("api/audit-logs")]
public sealed class AuditLogsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<AuditLogDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> GetAll(
        [FromQuery] string? entityName = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(new GetAuditLogsQuery(entityName, page, pageSize), cancellationToken);
        return Ok(result);
    }
}
