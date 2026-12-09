using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.Auth.Dtos;

public sealed record AuthUserDto(
    Guid Id,
    Guid TenantId,
    string FirstName,
    string LastName,
    string FullName,
    string Email,
    UserRole Role);

public sealed record AuthTenantSummaryDto(
    Guid Id,
    string Name,
    string DefaultCurrency,
    decimal DefaultVatRate,
    string? LogoUrl = null);

public sealed record AuthResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    AuthUserDto User,
    AuthTenantSummaryDto Tenant);

public sealed record CurrentUserResponse(
    AuthUserDto User,
    AuthTenantSummaryDto Tenant);

public static class AuthMappings
{
    public static AuthUserDto ToAuthUserDto(this User user) => new(
        user.Id,
        user.TenantId,
        user.FirstName,
        user.LastName,
        user.FullName,
        user.Email,
        user.Role);

    public static AuthTenantSummaryDto ToAuthTenantSummaryDto(this Tenant tenant) => new(
        tenant.Id,
        tenant.Name,
        tenant.DefaultCurrency,
        tenant.DefaultVatRate,
        tenant.BuildLogoUrl());
}
