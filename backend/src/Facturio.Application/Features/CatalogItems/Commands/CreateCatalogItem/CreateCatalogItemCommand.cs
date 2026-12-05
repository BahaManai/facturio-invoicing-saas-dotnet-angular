using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.CatalogItems.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.CatalogItems.Commands.CreateCatalogItem;

public sealed record CreateCatalogItemCommand(
    string Name,
    decimal UnitPrice,
    decimal? DefaultVatRate = null,
    string? Code = null,
    string? Description = null,
    string Unit = "Unité") : IRequest<CatalogItemDto>;

public sealed class CreateCatalogItemCommandValidator : AbstractValidator<CreateCatalogItemCommand>
{
    public CreateCatalogItemCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("Le nom de l'article est requis.").MaximumLength(200);
        RuleFor(x => x.UnitPrice).GreaterThanOrEqualTo(0m).WithMessage("Le prix unitaire ne peut pas être négatif.");
        RuleFor(x => x.DefaultVatRate).InclusiveBetween(0m, 100m).When(x => x.DefaultVatRate.HasValue);
        RuleFor(x => x.Code).MaximumLength(50);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.Unit).NotEmpty().MaximumLength(30);
    }
}

public sealed class CreateCatalogItemCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<CreateCatalogItemCommand, CatalogItemDto>
{
    public async Task<CatalogItemDto> Handle(CreateCatalogItemCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var normalizedCode = request.Code.Trim().ToUpperInvariant();
            var codeExists = await dbContext.CatalogItems
                .AnyAsync(c => c.Code == normalizedCode, cancellationToken);

            if (codeExists)
                throw new ConflictException($"Un article actif avec le code '{normalizedCode}' existe déjà.");
        }

        var vatRate = request.DefaultVatRate ?? await dbContext.Tenants
            .AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.DefaultVatRate)
            .FirstAsync(cancellationToken);

        var item = CatalogItem.Create(
            tenantId,
            request.Name,
            request.UnitPrice,
            vatRate,
            request.Code,
            request.Description,
            request.Unit);

        dbContext.CatalogItems.Add(item);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "CatalogItemCreated",
            nameof(CatalogItem),
            item.Id,
            new { item.Code, item.Name, item.UnitPrice },
            cancellationToken);

        return item.ToDto();
    }
}
