using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Users.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Users.Commands.SetUserStatus;

public sealed record SetUserStatusCommand(Guid UserId, bool IsActive) : IRequest<UserDto>;

public sealed class SetUserStatusCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<SetUserStatusCommand, UserDto>
{
    public async Task<UserDto> Handle(SetUserStatusCommand request, CancellationToken cancellationToken)
    {
        var tenantId = tenantContext.GetRequiredTenantId();
        var currentUserId = currentUserService.GetRequiredUserId();

        if (!request.IsActive && request.UserId == currentUserId)
            throw new DomainException("Vous ne pouvez pas désactiver votre propre compte.");

        var user = await dbContext.Users
            .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.UserId);

        user.SetActive(request.IsActive);

        if (!request.IsActive)
        {
            var now = dateTimeProvider.UtcNow;
            var activeTokens = await dbContext.RefreshTokens
                .Where(rt => rt.UserId == user.Id && rt.RevokedAt == null)
                .ToListAsync(cancellationToken);

            foreach (var token in activeTokens)
                token.Revoke(now);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        await auditService.LogAsync(
            tenantId,
            currentUserId,
            request.IsActive ? "UserActivated" : "UserDeactivated",
            nameof(User),
            user.Id,
            new { user.Email, user.IsActive },
            cancellationToken);

        return user.ToDto();
    }
}
