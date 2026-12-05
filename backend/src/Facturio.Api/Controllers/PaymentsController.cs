using Facturio.Application.Common.Models;
using Facturio.Application.Features.Invoices.Dtos;
using Facturio.Application.Features.Payments.Queries.GetPayments;
using Facturio.Domain.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/payments")]
public sealed class PaymentsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<PaymentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<PaymentDto>>> GetAll(
        [FromQuery] PaymentMethod? method = null,
        [FromQuery] Guid? invoiceId = null,
        [FromQuery] DateOnly? fromDate = null,
        [FromQuery] DateOnly? toDate = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(
            new GetPaymentsQuery(method, invoiceId, fromDate, toDate, page, pageSize),
            cancellationToken);
        return Ok(result);
    }
}
