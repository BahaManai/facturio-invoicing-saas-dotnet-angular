using Facturio.Application.Features.Accounting.Dtos;
using Facturio.Application.Features.Accounting.Queries.ExportClientsCsv;
using Facturio.Application.Features.Accounting.Queries.ExportInvoicesCsv;
using Facturio.Application.Features.Accounting.Queries.ExportPaymentsCsv;
using Facturio.Application.Features.Accounting.Queries.GetVatSummary;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/accounting")]
public sealed class AccountingController(ISender sender) : ControllerBase
{
    [HttpGet("vat-summary")]
    [ProducesResponseType(typeof(VatSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<VatSummaryDto>> GetVatSummary(
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(new GetVatSummaryQuery(fromDate, toDate), cancellationToken);
        return Ok(result);
    }

    [HttpGet("exports/invoices")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ExportInvoicesCsv(
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        [FromQuery] InvoiceStatus? status = null,
        CancellationToken cancellationToken = default)
    {
        var file = await sender.Send(new ExportInvoicesCsvQuery(fromDate, toDate, status), cancellationToken);
        return File(file.Content, file.ContentType, file.FileName);
    }

    [HttpGet("exports/payments")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ExportPaymentsCsv(
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        CancellationToken cancellationToken = default)
    {
        var file = await sender.Send(new ExportPaymentsCsvQuery(fromDate, toDate), cancellationToken);
        return File(file.Content, file.ContentType, file.FileName);
    }

    [HttpGet("exports/clients")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    public async Task<IActionResult> ExportClientsCsv(CancellationToken cancellationToken = default)
    {
        var file = await sender.Send(new ExportClientsCsvQuery(), cancellationToken);
        return File(file.Content, file.ContentType, file.FileName);
    }
}
