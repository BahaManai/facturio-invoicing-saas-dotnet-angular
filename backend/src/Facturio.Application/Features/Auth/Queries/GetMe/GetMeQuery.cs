using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Auth.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Auth.Queries.GetMe;

public sealed record GetMeQuery : IRequest<CurrentUserResponse>;

public sealed class GetMeQueryHandler(
    IApplicationDbContext dbContext,
    ICurrentUserService currentUserService)
    : IRequestHandler<GetMeQuery, CurrentUserResponse>
{
    public async Task<CurrentUserResponse> Handle(GetMeQuery request, CancellationToken cancellationToken)
    {
        var userId = currentUserService.GetRequiredUserId();

        var user = await dbContext.Users
            .AsNoTracking()
            .Include(u => u.Tenant)
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new NotFoundException(nameof(User), userId);

        return new CurrentUserResponse(
            user.ToAuthUserDto(),
            user.Tenant.ToAuthTenantSummaryDto());
    }
}
