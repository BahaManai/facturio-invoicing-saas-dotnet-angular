using Facturio.Application.Common.Models;
using Facturio.Application.Features.CatalogItems.Commands.CreateCatalogItem;
using Facturio.Application.Features.CatalogItems.Commands.DeleteCatalogItem;
using Facturio.Application.Features.CatalogItems.Commands.UpdateCatalogItem;
using Facturio.Application.Features.CatalogItems.Dtos;
using Facturio.Application.Features.CatalogItems.Queries.GetCatalogItemById;
using Facturio.Application.Features.CatalogItems.Queries.GetCatalogItems;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/catalog-items")]
public sealed class CatalogItemsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<CatalogItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<CatalogItemDto>>> GetAll(
        [FromQuery] string? search = null,
        [FromQuery] bool? activeOnly = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(new GetCatalogItemsQuery(search, activeOnly, page, pageSize), cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(CatalogItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CatalogItemDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetCatalogItemByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    [ProducesResponseType(typeof(CatalogItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CatalogItemDto>> Create(
        [FromBody] CreateCatalogItemCommand command,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(CatalogItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CatalogItemDto>> Update(
        Guid id,
        [FromBody] UpdateCatalogItemRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateCatalogItemCommand(
            id,
            request.Name,
            request.UnitPrice,
            request.DefaultVatRate,
            request.Code,
            request.Description,
            request.Unit,
            request.IsActive);

        var result = await sender.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await sender.Send(new DeleteCatalogItemCommand(id), cancellationToken);
        return NoContent();
    }
}

public sealed record UpdateCatalogItemRequest(
    string Name,
    decimal UnitPrice,
    decimal DefaultVatRate,
    string? Code,
    string? Description,
    string Unit,
    bool IsActive);
