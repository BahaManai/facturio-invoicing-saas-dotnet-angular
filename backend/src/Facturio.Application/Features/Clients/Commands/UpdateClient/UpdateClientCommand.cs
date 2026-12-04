using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Clients.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Clients.Commands.UpdateClient;

public sealed record UpdateClientCommand(
    Guid Id,
    string CompanyName,
    string Email,
    string? ContactName,
    string? Phone,
    string? Address,
    string? City,
    string? Country,
    string? TaxNumber,
    int? DefaultPaymentTermsDays,
    string? Notes) : IRequest<ClientDto>;

public sealed class UpdateClientCommandValidator : AbstractValidator<UpdateClientCommand>
{
    public UpdateClientCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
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

public sealed class UpdateClientCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<UpdateClientCommand, ClientDto>
{
    public async Task<ClientDto> Handle(UpdateClientCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var client = await dbContext.Clients
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Client), request.Id);

        var duplicateEmail = await dbContext.Clients
            .AnyAsync(c => c.Id != request.Id && c.Email == normalizedEmail, cancellationToken);

        if (duplicateEmail)
            throw new ConflictException($"Un autre client actif utilise déjà l'adresse e-mail '{normalizedEmail}'.");

        client.Update(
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

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "ClientUpdated",
            nameof(Client),
            client.Id,
            new { client.CompanyName, client.Email },
            cancellationToken);

        return client.ToDto();
    }
}
