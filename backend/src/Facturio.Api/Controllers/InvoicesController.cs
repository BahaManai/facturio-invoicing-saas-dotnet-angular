using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Commands.CancelInvoice;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Invoices.Commands.IssueInvoice;
using Facturio.Application.Features.Invoices.Commands.SendInvoiceEmail;
using Facturio.Application.Features.Invoices.Commands.UpdateInvoice;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Application.Features.Invoices.Queries.GetInvoiceById;
using Facturio.Application.Features.Invoices.Queries.GetInvoicePdf;
using Facturio.Application.Features.Invoices.Queries.GetInvoices;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Features.Payments.Queries.GetInvoicePayments;
using Facturio.Application.Features.Reminders.Commands.GenerateReminder;
using Facturio.Application.Features.Reminders.Dtos;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/invoices")]
public sealed class InvoicesController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<InvoiceSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<InvoiceSummaryDto>>> GetAll(
        [FromQuery] InvoiceStatus? status = null,
        [FromQuery] Guid? clientId = null,
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        [FromQuery] bool overdueOnly = false,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(
            new GetInvoicesQuery(status, clientId, fromDate, toDate, overdueOnly, search, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InvoiceDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetInvoiceByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}/pdf")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken cancellationToken)
    {
        var pdf = await sender.Send(new GetInvoicePdfQuery(id), cancellationToken);
        return File(pdf.Content, pdf.ContentType, pdf.FileName);
    }

    [HttpPost("{id:guid}/send-email")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SendEmail(
        Guid id,
        [FromBody] SendInvoiceEmailRequest? request,
        CancellationToken cancellationToken)
    {
        await sender.Send(new SendInvoiceEmailCommand(id, request?.CustomMessage), cancellationToken);
        return NoContent();
    }

    [HttpPost]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InvoiceDto>> Create(
        [FromBody] CreateInvoiceCommand command,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<InvoiceDto>> Update(
        Guid id,
        [FromBody] UpdateInvoiceRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateInvoiceCommand(
            id,
            request.ClientId,
            request.IssueDate,
            request.DueDate,
            request.Currency,
            request.StampDutyAmount,
            request.Notes,
            request.Items);

        var result = await sender.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/issue")]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<InvoiceDto>> Issue(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new IssueInvoiceCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/cancel")]
    [Authorize(Roles = nameof(UserRole.TenantAdmin))]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<InvoiceDto>> Cancel(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CancelInvoiceCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}/payments")]
    [ProducesResponseType(typeof(IReadOnlyList<PaymentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<PaymentDto>>> GetPayments(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetInvoicePaymentsQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/payments")]
    [ProducesResponseType(typeof(PaymentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PaymentDto>> RecordPayment(
        Guid id,
        [FromBody] RecordPaymentRequest request,
        CancellationToken cancellationToken)
    {
        var command = new RecordPaymentCommand(
            id,
            request.Amount,
            request.PaymentDate,
            request.Method,
            request.Reference,
            request.Notes);

        var result = await sender.Send(command, cancellationToken);
        return Created($"/api/invoices/{id}/payments", result);
    }

    [HttpPost("{id:guid}/reminders/generate")]
    [ProducesResponseType(typeof(ReminderDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ReminderDto>> GenerateReminder(
        Guid id,
        [FromBody] GenerateReminderRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GenerateReminderCommand(id, request?.Level), cancellationToken);
        return Created($"/api/reminders/{result.Id}", result);
    }
}

public sealed record UpdateInvoiceRequest(
    Guid ClientId,
    DateOnly IssueDate,
    DateOnly DueDate,
    string Currency,
    decimal StampDutyAmount,
    string? Notes,
    IReadOnlyList<DocumentLineInput> Items);

public sealed record RecordPaymentRequest(
    decimal Amount,
    DateOnly? PaymentDate,
    PaymentMethod Method,
    string? Reference = null,
    string? Notes = null);

public sealed record SendInvoiceEmailRequest(string? CustomMessage = null);

public sealed record GenerateReminderRequest(ReminderLevel? Level = null);
