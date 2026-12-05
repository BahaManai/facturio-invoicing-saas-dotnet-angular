using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.CatalogItems.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.CatalogItems.Commands.UpdateCatalogItem;

public sealed record UpdateCatalogItemCommand(
    Guid Id,
    string Name,
    decimal UnitPrice,
    decimal DefaultVatRate,
    string? Code,
    string? Description,
    string Unit,
    bool IsActive) : IRequest<CatalogItemDto>;

public sealed class UpdateCatalogItemCommandValidator : AbstractValidator<UpdateCatalogItemCommand>
{
    public UpdateCatalogItemCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.UnitPrice).GreaterThanOrEqualTo(0m);
        RuleFor(x => x.DefaultVatRate).InclusiveBetween(0m, 100m);
        RuleFor(x => x.Code).MaximumLength(50);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.Unit).NotEmpty().MaximumLength(30);
    }
}

public sealed class UpdateCatalogItemCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateCatalogItemCommand, CatalogItemDto>
{
    public async Task<CatalogItemDto> Handle(UpdateCatalogItemCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var item = await dbContext.CatalogItems
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(CatalogItem), request.Id);

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var normalizedCode = request.Code.Trim().ToUpperInvariant();
            var duplicateCode = await dbContext.CatalogItems
                .AnyAsync(c => c.Id != request.Id && c.Code == normalizedCode, cancellationToken);

            if (duplicateCode)
                throw new ConflictException($"Un autre article actif utilise déjà le code '{normalizedCode}'.");
        }

        item.Update(
            request.Name,
            request.UnitPrice,
            request.DefaultVatRate,
            request.Code,
            request.Description,
            request.Unit,
            request.IsActive);

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "CatalogItemUpdated",
            nameof(CatalogItem),
            item.Id,
            new { item.Code, item.Name, item.UnitPrice, item.IsActive },
            cancellationToken);

        return item.ToDto();
    }
}
