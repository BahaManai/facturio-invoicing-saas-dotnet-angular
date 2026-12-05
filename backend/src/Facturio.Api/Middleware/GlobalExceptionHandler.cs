using Facturio.Application.Common.Exceptions;
using Facturio.Domain.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Api.Middleware;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        ProblemDetails problemDetails = exception switch
        {
            ValidationException validationEx => new ValidationProblemDetails(
                validationEx.Errors.ToDictionary(k => k.Key, v => v.Value))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Erreur de validation",
                Detail = validationEx.Message,
                Instance = httpContext.Request.Path
            },
            UnauthorizedException unauthorizedEx => new ProblemDetails
            {
                Status = StatusCodes.Status401Unauthorized,
                Title = "Non authentifié",
                Detail = unauthorizedEx.Message,
                Instance = httpContext.Request.Path
            },
            ForbiddenException forbiddenEx => new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "Accès refusé",
                Detail = forbiddenEx.Message,
                Instance = httpContext.Request.Path
            },
            NotFoundException notFoundEx => new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Title = "Ressource introuvable",
                Detail = notFoundEx.Message,
                Instance = httpContext.Request.Path
            },
            ConflictException conflictEx => new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Conflit",
                Detail = conflictEx.Message,
                Instance = httpContext.Request.Path
            },
            DbUpdateConcurrencyException => new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Title = "Conflit de concurrence",
                Detail = "La ressource a été modifiée simultanément par une autre opération. Veuillez recharger et réessayer.",
                Instance = httpContext.Request.Path
            },
            DomainException domainEx => new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Règle métier non respectée",
                Detail = domainEx.Message,
                Instance = httpContext.Request.Path
            },
            _ => new ProblemDetails
            {
                Status = StatusCodes.Status500InternalServerError,
                Title = "Erreur interne du serveur",
                Detail = "Une erreur inattendue est survenue.",
                Instance = httpContext.Request.Path
            }
        };

        if (problemDetails.Status >= 500)
        {
            logger.LogError(exception, "Unhandled exception on {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        }
        else if (exception is ValidationException valEx)
        {
            var details = string.Join(" | ", valEx.Errors.Select(kvp => $"{kvp.Key}: {string.Join(", ", kvp.Value)}"));
            logger.LogWarning("Validation failed (400) on {Method} {Path} => {ValidationDetails}",
                httpContext.Request.Method, httpContext.Request.Path, details);
        }
        else
        {
            logger.LogWarning("Handled exception ({Status}) on {Method} {Path}: {Message}",
                problemDetails.Status, httpContext.Request.Method, httpContext.Request.Path, exception.Message);
        }

        httpContext.Response.StatusCode = problemDetails.Status ?? StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(
            problemDetails,
            problemDetails.GetType(),
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);
        return true;
    }
}
