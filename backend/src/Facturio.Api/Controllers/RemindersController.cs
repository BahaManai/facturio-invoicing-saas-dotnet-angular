using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Reminders.Commands.RunOverdueScan;
using Facturio.Application.Features.Reminders.Commands.SendReminder;
using Facturio.Application.Features.Reminders.Commands.UpdateReminder;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Application.Features.Reminders.Queries.GetReminderById;
using Facturio.Application.Features.Reminders.Queries.GetReminders;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/reminders")]
public sealed class RemindersController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ReminderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ReminderDto>>> GetAll(
        [FromQuery] ReminderStatus? status = null,
        [FromQuery] ReminderLevel? level = null,
        [FromQuery] Guid? invoiceId = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(
            new GetRemindersQuery(status, level, invoiceId, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ReminderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ReminderDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetReminderByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(ReminderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ReminderDto>> Update(
        Guid id,
        [FromBody] UpdateReminderRequest request,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new UpdateReminderCommand(id, request.Subject, request.Content), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/send")]
    [ProducesResponseType(typeof(ReminderDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ReminderDto>> Send(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new SendReminderCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("run-overdue-scan")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [ProducesResponseType(typeof(OverdueScanSummary), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<OverdueScanSummary>> RunOverdueScan(CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RunOverdueScanCommand(), cancellationToken);
        return Ok(result);
    }
}

public sealed record UpdateReminderRequest(string Subject, string Content);
