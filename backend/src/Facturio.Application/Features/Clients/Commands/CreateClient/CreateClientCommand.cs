using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Clients.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Clients.Commands.CreateClient;

public sealed record CreateClientCommand(
    string CompanyName,
    string Email,
    string? ContactName = null,
    string? Phone = null,
    string? Address = null,
    string? City = null,
    string? Country = null,
    string? TaxNumber = null,
    int? DefaultPaymentTermsDays = null,
    string? Notes = null) : IRequest<ClientDto>;

public sealed class CreateClientCommandValidator : AbstractValidator<CreateClientCommand>
{
    public CreateClientCommandValidator()
    {
        RuleFor(x => x.CompanyName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.ContactName).MaximumLength(150);
        RuleFor(x => x.Phone).MaximumLength(30);
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.City).MaximumLength(100);
        RuleFor(x => x.Country).MaximumLength(100);
        RuleFor(x => x.TaxNumber).MaximumLength(50);
        RuleFor(x => x.DefaultPaymentTermsDays).InclusiveBetween(0, 365).When(x => x.DefaultPaymentTermsDays.HasValue);
        RuleFor(x => x.Notes).MaximumLength(1000);
    }
}

public sealed class CreateClientCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<CreateClientCommand, ClientDto>
{
    public async Task<ClientDto> Handle(CreateClientCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var exists = await dbContext.Clients
            .AnyAsync(c => c.Email == normalizedEmail, cancellationToken);

        if (exists)
            throw new ConflictException($"Un client actif avec l'adresse e-mail '{normalizedEmail}' existe déjà.");

        var client = Client.Create(
            tenantId,
            request.CompanyName,
            normalizedEmail,
            request.ContactName,
            request.Phone,
            request.Address,
            request.City,
            request.Country,
            request.TaxNumber,
            request.DefaultPaymentTermsDays,
            request.Notes);

        dbContext.Clients.Add(client);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "ClientCreated",
            nameof(Client),
            client.Id,
            new { client.CompanyName, client.Email },
            cancellationToken);

        return client.ToDto();
    }
}
