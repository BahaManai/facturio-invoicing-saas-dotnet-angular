using Facturio.Domain.Entities;

namespace Facturio.Application.Features.CatalogItems.Dtos;

public sealed record CatalogItemDto(
    Guid Id,
    string? Code,
    string Name,
    string? Description,
    string Unit,
    decimal UnitPrice,
    decimal DefaultVatRate,
    bool IsActive,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class CatalogItemMappings
{
    public static CatalogItemDto ToDto(this CatalogItem item) => new(
        item.Id,
        item.Code,
        item.Name,
        item.Description,
        item.Unit,
        item.UnitPrice,
        item.DefaultVatRate,
        item.IsActive,
        item.CreatedAt,
        item.UpdatedAt);
}
