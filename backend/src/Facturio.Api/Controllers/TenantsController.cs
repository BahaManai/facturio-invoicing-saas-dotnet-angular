using Facturio.Application.Features.Tenants.Commands.DeleteTenantLogo;
using Facturio.Application.Features.Tenants.Commands.UpdateCurrentTenant;
using Facturio.Application.Features.Tenants.Commands.UploadTenantLogo;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Application.Features.Tenants.Queries.GetCurrentTenant;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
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

    [HttpPost("current/logo")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(3 * 1024 * 1024)]
    [ProducesResponseType(typeof(TenantDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TenantDto>> UploadLogo(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            throw new DomainException("Veuillez sélectionner un fichier image valide (PNG, JPEG ou WebP).");

        if (file.Length > UploadTenantLogoCommandHandler.MaxLogoBytes)
            throw new DomainException("Le logo ne doit pas dépasser 2 Mo.");

        await using var stream = new MemoryStream((int)file.Length);
        await file.CopyToAsync(stream, cancellationToken);

        var result = await sender.Send(
            new UploadTenantLogoCommand(stream.ToArray(), file.FileName),
            cancellationToken);
        return Ok(result);
    }

    [HttpDelete("current/logo")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [ProducesResponseType(typeof(TenantDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<TenantDto>> DeleteLogo(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new DeleteTenantLogoCommand(), cancellationToken);
        return Ok(result);
    }
}
