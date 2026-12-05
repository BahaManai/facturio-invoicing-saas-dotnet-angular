using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Application.Features.Quotes.Commands.AcceptQuote;
using Facturio.Application.Features.Quotes.Commands.ConvertQuoteToInvoice;
using Facturio.Application.Features.Quotes.Commands.CreateQuote;
using Facturio.Application.Features.Quotes.Commands.RejectQuote;
using Facturio.Application.Features.Quotes.Commands.SendQuote;
using Facturio.Application.Features.Quotes.Commands.UpdateQuote;
using Facturio.Application.Features.Quotes.Dtos;
using Facturio.Application.Features.Quotes.Queries.GetQuoteById;
using Facturio.Application.Features.Quotes.Queries.GetQuotePdf;
using Facturio.Application.Features.Quotes.Queries.GetQuotes;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/quotes")]
public sealed class QuotesController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<QuoteSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<QuoteSummaryDto>>> GetAll(
        [FromQuery] QuoteStatus? status = null,
        [FromQuery] Guid? clientId = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(
            new GetQuotesQuery(status, clientId, search, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<QuoteDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetQuoteByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}/pdf")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken cancellationToken)
    {
        var pdf = await sender.Send(new GetQuotePdfQuery(id), cancellationToken);
        return File(pdf.Content, pdf.ContentType, pdf.FileName);
    }

    [HttpPost]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<QuoteDto>> Create(
        [FromBody] CreateQuoteCommand command,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QuoteDto>> Update(
        Guid id,
        [FromBody] UpdateQuoteRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateQuoteCommand(
            id,
            request.ClientId,
            request.IssueDate,
            request.ValidUntil,
            request.Currency,
            request.Notes,
            request.TermsAndConditions,
            request.Items);

        var result = await sender.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/send")]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QuoteDto>> Send(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new SendQuoteCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/accept")]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QuoteDto>> Accept(
        Guid id,
        [FromBody] AcceptQuoteRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new AcceptQuoteCommand(id, request?.AcceptedByName), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/reject")]
    [ProducesResponseType(typeof(QuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QuoteDto>> Reject(Guid id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RejectQuoteCommand(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost("{id:guid}/convert-to-invoice")]
    [ProducesResponseType(typeof(InvoiceDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<InvoiceDto>> ConvertToInvoice(
        Guid id,
        [FromBody] ConvertQuoteToInvoiceRequest? request,
        CancellationToken cancellationToken)
    {
        var command = new ConvertQuoteToInvoiceCommand(
            id,
            request?.IssueDate,
            request?.DueDate,
            request?.StampDutyAmount,
            request?.IssueImmediately ?? false,
            request?.Notes);

        var result = await sender.Send(command, cancellationToken);
        return Created($"/api/invoices/{result.Id}", result);
    }
}

public sealed record UpdateQuoteRequest(
    Guid ClientId,
    DateOnly IssueDate,
    DateOnly ValidUntil,
    string Currency,
    string? Notes,
    string? TermsAndConditions,
    IReadOnlyList<DocumentLineInput> Items);

public sealed record AcceptQuoteRequest(string? AcceptedByName = null);

public sealed record ConvertQuoteToInvoiceRequest(
    DateOnly? IssueDate = null,
    DateOnly? DueDate = null,
    decimal? StampDutyAmount = null,
    bool IssueImmediately = false,
    string? Notes = null);
