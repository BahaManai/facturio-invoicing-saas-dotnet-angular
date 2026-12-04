using Facturio.Application.Features.Auth.Commands.Login;
using Facturio.Application.Features.Auth.Commands.RefreshToken;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Facturio.Application.Tests.Auth;

public sealed class AuthFlowTests
{
    [Fact]
    public async Task RegisterLoginAndRefresh_ShouldRotateRefreshTokenAndAuditRegistration()
    {
        using var fixture = new FacturioTestFixture();

        var registerHandler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var registered = await registerHandler.Handle(
            new RegisterTenantCommand(
                CompanyName: "Nova Agency",
                Email: "admin@nova.tn",
                Password: "Password123",
                FirstName: "Sami",
                LastName: "Ben Ali",
                DefaultCurrency: "TND",
                DefaultVatRate: 19m),
            CancellationToken.None);

        Assert.NotEmpty(registered.AccessToken);
        Assert.NotEmpty(registered.RefreshToken);
        Assert.Equal(UserRole.TenantAdmin, registered.User.Role);
        Assert.Equal("Nova Agency", registered.Tenant.Name);

        // Vérifier l'enregistrement du journal d'audit
        fixture.CurrentUser.SetContext(registered.Tenant.Id, registered.User.Id);
        var auditCount = await fixture.DbContext.AuditLogs.CountAsync();
        Assert.Equal(1, auditCount);

        // Login valide
        fixture.CurrentUser.Clear();
        var loginHandler = new LoginCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var loggedIn = await loginHandler.Handle(
            new LoginCommand("ADMIN@NOVA.TN", "Password123"),
            CancellationToken.None);

        Assert.Equal(registered.User.Id, loggedIn.User.Id);

        // Mauvais mot de passe -> 401
        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            loginHandler.Handle(new LoginCommand("admin@nova.tn", "WrongPass1"), CancellationToken.None));

        // Rotation du Refresh Token
        var refreshHandler = new RefreshTokenCommandHandler(
            fixture.DbContext, fixture.JwtTokenGenerator, fixture.Clock);

        var refreshed = await refreshHandler.Handle(
            new RefreshTokenCommand(loggedIn.RefreshToken),
            CancellationToken.None);

        Assert.NotEqual(loggedIn.RefreshToken, refreshed.RefreshToken);

        // Réutiliser l'ancien Refresh Token déjà révoqué -> 401
        await Assert.ThrowsAsync<UnauthorizedException>(() =>
            refreshHandler.Handle(new RefreshTokenCommand(loggedIn.RefreshToken), CancellationToken.None));
    }

    [Fact]
    public async Task RegisterTenant_WithDuplicateEmail_ShouldThrowConflictException()
    {
        using var fixture = new FacturioTestFixture();

        var handler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        await handler.Handle(
            new RegisterTenantCommand("Alpha", "dup@facturio.tn", "Password123", "A", "B"),
            CancellationToken.None);

        await Assert.ThrowsAsync<ConflictException>(() =>
            handler.Handle(
                new RegisterTenantCommand("Beta", "DUP@facturio.tn", "Password123", "C", "D"),
                CancellationToken.None));
    }
}
