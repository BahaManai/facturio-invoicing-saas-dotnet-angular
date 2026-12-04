using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Auth.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Auth.Commands.Login;

public sealed record LoginCommand(string Email, string Password) : IRequest<AuthResponse>;

public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Password).NotEmpty();
    }
}

public sealed class LoginCommandHandler(
    IApplicationDbContext dbContext,
    IPasswordHasher passwordHasher,
    IJwtTokenGenerator jwtTokenGenerator,
    IDateTimeProvider dateTimeProvider)
    : IRequestHandler<LoginCommand, AuthResponse>
{
    public async Task<AuthResponse> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var user = await dbContext.Users
            .IgnoreQueryFilters()
            .Include(u => u.Tenant)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, cancellationToken);

        if (user is null || !passwordHasher.Verify(request.Password, user.PasswordHash))
            throw new UnauthorizedException("Adresse e-mail ou mot de passe incorrect.");

        if (!user.IsActive)
            throw new ForbiddenException("Ce compte utilisateur est désactivé.");

        if (!user.Tenant.IsActive)
            throw new ForbiddenException("Cet espace entreprise est désactivé.");

        var now = dateTimeProvider.UtcNow;
        user.RecordLogin(now);

        var (accessToken, expiresAt) = jwtTokenGenerator.GenerateAccessToken(user);
        var rawRefreshToken = jwtTokenGenerator.GenerateRefreshToken();
        var refreshTokenEntity = Domain.Entities.RefreshToken.Create(
            tenantId: user.TenantId,
            userId: user.Id,
            tokenHash: jwtTokenGenerator.HashToken(rawRefreshToken),
            expiresAt: now.AddDays(jwtTokenGenerator.RefreshTokenDays),
            createdAt: now);

        dbContext.RefreshTokens.Add(refreshTokenEntity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new AuthResponse(
            accessToken,
            expiresAt,
            rawRefreshToken,
            user.ToAuthUserDto(),
            user.Tenant.ToAuthTenantSummaryDto());
    }
}
