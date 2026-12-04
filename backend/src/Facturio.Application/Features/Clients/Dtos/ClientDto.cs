using Facturio.Domain.Entities;

namespace Facturio.Application.Features.Clients.Dtos;

public sealed record ClientDto(
    Guid Id,
    string CompanyName,
    string? ContactName,
    string Email,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string? TaxNumber,
    int? DefaultPaymentTermsDays,
    string? Notes,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class ClientMappings
{
    public static ClientDto ToDto(this Client client) => new(
        client.Id,
        client.CompanyName,
        client.ContactName,
        client.Email,
        client.Phone,
        client.Address,
        client.City,
        client.Country,
        client.TaxNumber,
        client.DefaultPaymentTermsDays,
        client.Notes,
        client.CreatedAt,
        client.UpdatedAt);
}
