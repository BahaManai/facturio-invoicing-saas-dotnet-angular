using Facturio.Application.Features.PublicPortal.Commands.RespondToPublicQuote;
using Facturio.Application.Features.PublicPortal.Dtos;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicInvoice;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicInvoicePdf;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicQuote;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicQuotePdf;
using Facturio.Application.Features.PublicPortal.Queries.GetPublicTenantLogo;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facturio.Api.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/public")]
public sealed class PublicPortalController(ISender sender) : ControllerBase
{
    [HttpGet("quotes/{token}")]
    [ProducesResponseType(typeof(PublicQuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PublicQuoteDto>> GetQuote(string token, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetPublicQuoteQuery(token), cancellationToken);
        return Ok(result);
    }

    [HttpGet("quotes/{token}/pdf")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadQuotePdf(string token, CancellationToken cancellationToken)
    {
        var pdf = await sender.Send(new GetPublicQuotePdfQuery(token), cancellationToken);
        return File(pdf.Content, pdf.ContentType, pdf.FileName);
    }

    [HttpPost("quotes/{token}/accept")]
    [ProducesResponseType(typeof(PublicQuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PublicQuoteDto>> AcceptQuote(
        string token,
        [FromBody] PublicQuoteResponseRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(
            new RespondToPublicQuoteCommand(token, Accept: true, request?.ClientName),
            cancellationToken);
        return Ok(result);
    }

    [HttpPost("quotes/{token}/reject")]
    [ProducesResponseType(typeof(PublicQuoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<PublicQuoteDto>> RejectQuote(
        string token,
        [FromBody] PublicQuoteResponseRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(
            new RespondToPublicQuoteCommand(token, Accept: false, request?.ClientName),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("invoices/{token}")]
    [ProducesResponseType(typeof(PublicInvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PublicInvoiceDto>> GetInvoice(string token, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetPublicInvoiceQuery(token), cancellationToken);
        return Ok(result);
    }

    [HttpGet("invoices/{token}/pdf")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadInvoicePdf(string token, CancellationToken cancellationToken)
    {
        var pdf = await sender.Send(new GetPublicInvoicePdfQuery(token), cancellationToken);
        return File(pdf.Content, pdf.ContentType, pdf.FileName);
    }

    [HttpGet("tenants/{tenantId:guid}/logo")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTenantLogo(Guid tenantId, CancellationToken cancellationToken)
    {
        var logo = await sender.Send(new GetPublicTenantLogoQuery(tenantId), cancellationToken);
        Response.Headers.CacheControl = "public, max-age=86400";
        return File(logo.Content, logo.ContentType);
    }
}

public sealed record PublicQuoteResponseRequest(string? ClientName = null);
