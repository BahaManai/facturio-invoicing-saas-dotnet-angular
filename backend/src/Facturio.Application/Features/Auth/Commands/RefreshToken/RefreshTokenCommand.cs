using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Auth.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Auth.Commands.RefreshToken;

public sealed record RefreshTokenCommand(string RefreshToken) : IRequest<AuthResponse>;

public sealed class RefreshTokenCommandValidator : AbstractValidator<RefreshTokenCommand>
{
    public RefreshTokenCommandValidator()
    {
        RuleFor(x => x.RefreshToken).NotEmpty();
    }
}

public sealed class RefreshTokenCommandHandler(
    IApplicationDbContext dbContext,
    IJwtTokenGenerator jwtTokenGenerator,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<RefreshTokenCommand, AuthResponse>
{
    public async Task<AuthResponse> Handle(RefreshTokenCommand request, CancellationToken cancellationToken)
    {
        var tokenHash = jwtTokenGenerator.HashToken(request.RefreshToken);
        var now = dateTimeProvider.UtcNow;

        var existingToken = await dbContext.RefreshTokens
            .IgnoreQueryFilters()
            .Include(rt => rt.User)
            .ThenInclude(u => u.Tenant)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

        if (existingToken is null || !existingToken.IsActive(now))
            throw new UnauthorizedException("Refresh token invalide ou expiré.");

        if (!existingToken.User.IsActive || !existingToken.User.Tenant.IsActive)
            throw new ForbiddenException("Le compte ou l'espace entreprise est désactivé.");

        var (accessToken, expiresAt) = jwtTokenGenerator.GenerateAccessToken(existingToken.User);
        var newRawRefreshToken = jwtTokenGenerator.GenerateRefreshToken();
        var newTokenHash = jwtTokenGenerator.HashToken(newRawRefreshToken);

        existingToken.Revoke(now, replacedByTokenHash: newTokenHash);

        var replacementToken = Domain.Entities.RefreshToken.Create(
            tenantId: existingToken.TenantId,
            userId: existingToken.UserId,
            tokenHash: newTokenHash,
            expiresAt: now.AddDays(jwtTokenGenerator.RefreshTokenDays),
            createdAt: now);

        dbContext.RefreshTokens.Add(replacementToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new AuthResponse(
            accessToken,
            expiresAt,
            newRawRefreshToken,
            existingToken.User.ToAuthUserDto(),
            existingToken.User.Tenant.ToAuthTenantSummaryDto());
    }
}
