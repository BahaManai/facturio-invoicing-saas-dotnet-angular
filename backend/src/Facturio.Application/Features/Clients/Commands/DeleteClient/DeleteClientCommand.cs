using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Clients.Commands.DeleteClient;

public sealed record DeleteClientCommand(Guid Id) : IRequest;

public sealed class DeleteClientCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IAuditService auditService)
    : IRequestHandler<DeleteClientCommand>
{
    public async Task Handle(DeleteClientCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();

        var client = await dbContext.Clients
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Client), request.Id);

        dbContext.Clients.Remove(client);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "ClientArchived",
            nameof(Client),
            client.Id,
            new { client.CompanyName, client.Email },
            cancellationToken);
    }
}
