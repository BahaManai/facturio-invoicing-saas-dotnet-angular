using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Clients.Commands.DeleteClient;
using Facturio.Application.Features.Clients.Commands.UpdateClient;
using Facturio.Application.Features.Clients.Queries.GetClientById;
using Facturio.Application.Features.Clients.Queries.GetClients;
using Facturio.Application.Features.Users.Commands.CreateUser;
using Facturio.Application.Features.Users.Commands.SetUserStatus;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Facturio.Application.Tests.MultiTenancy;

public sealed class MultiTenantIsolationAndSoftDeleteTests
{
    [Fact]
    public async Task GlobalQueryFilters_ShouldStrictlyIsolateClientsBetweenTenants_AndFailClosedWithoutTenant()
    {
        using var fixture = new FacturioTestFixture();

        var registerHandler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenantA = await registerHandler.Handle(
            new RegisterTenantCommand("Entreprise A", "admin-a@test.tn", "Password123", "Ali", "A"),
            CancellationToken.None);

        var tenantB = await registerHandler.Handle(
            new RegisterTenantCommand("Entreprise B", "admin-b@test.tn", "Password123", "Benoit", "B"),
            CancellationToken.None);

        var createClient = new CreateClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var getClients = new GetClientsQueryHandler(fixture.DbContext);
        var getClientById = new GetClientByIdQueryHandler(fixture.DbContext);
        var updateClient = new UpdateClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var deleteClient = new DeleteClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);

        // Tenant A crée 2 clients
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var clientA1 = await createClient.Handle(
            new CreateClientCommand("Client A1", "c1@alpha.tn"), CancellationToken.None);
        await createClient.Handle(
            new CreateClientCommand("Client A2", "c2@alpha.tn"), CancellationToken.None);

        // Tenant B crée 1 client (même email autorisé car autre Tenant !)
        fixture.CurrentUser.SetContext(tenantB.Tenant.Id, tenantB.User.Id);
        await createClient.Handle(
            new CreateClientCommand("Client B1", "c1@alpha.tn"), CancellationToken.None);

        // 1. Tenant B ne voit que son propre client
        var listB = await getClients.Handle(new GetClientsQuery(), CancellationToken.None);
        Assert.Equal(1, listB.TotalCount);
        Assert.Equal("Client B1", listB.Items[0].CompanyName);

        // 2. Tenant B ne peut ni lire, ni modifier, ni supprimer le client de Tenant A
        await Assert.ThrowsAsync<NotFoundException>(() =>
            getClientById.Handle(new GetClientByIdQuery(clientA1.Id), CancellationToken.None));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            updateClient.Handle(
                new UpdateClientCommand(clientA1.Id, "Hack", "hack@b.tn", null, null, null, null, null, null, null, null),
                CancellationToken.None));

        await Assert.ThrowsAsync<NotFoundException>(() =>
            deleteClient.Handle(new DeleteClientCommand(clientA1.Id), CancellationToken.None));

        // 3. Fail-closed : sans contexte Tenant, 0 client visible
        fixture.CurrentUser.Clear();
        var listNoTenant = await getClients.Handle(new GetClientsQuery(), CancellationToken.None);
        Assert.Equal(0, listNoTenant.TotalCount);

        // 4. Tenant A voit toujours ses 2 clients intacts
        fixture.CurrentUser.SetContext(tenantA.Tenant.Id, tenantA.User.Id);
        var listA = await getClients.Handle(new GetClientsQuery(), CancellationToken.None);
        Assert.Equal(2, listA.TotalCount);
    }

    [Fact]
    public async Task DeleteClient_ShouldPerformSoftDelete_AndAllowEmailReuse()
    {
        using var fixture = new FacturioTestFixture();

        var registerHandler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenant = await registerHandler.Handle(
            new RegisterTenantCommand("Studio K", "admin@studiok.tn", "Password123", "Karim", "K"),
            CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id);

        var createClient = new CreateClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var deleteClient = new DeleteClientCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService);
        var getClients = new GetClientsQueryHandler(fixture.DbContext);

        var client = await createClient.Handle(
            new CreateClientCommand("Acme Client", "contact@acme.tn"), CancellationToken.None);

        await deleteClient.Handle(new DeleteClientCommand(client.Id), CancellationToken.None);

        // Invisible dans les requêtes normales
        var activeList = await getClients.Handle(new GetClientsQuery(), CancellationToken.None);
        Assert.Equal(0, activeList.TotalCount);

        // Toujours archivé en base (Soft Delete)
        var archived = await fixture.DbContext.Clients
            .IgnoreQueryFilters()
            .SingleAsync(c => c.Id == client.Id);
        Assert.True(archived.IsDeleted);
        Assert.NotNull(archived.DeletedAt);

        // Réutilisation de l'e-mail autorisée après archivage
        var recreated = await createClient.Handle(
            new CreateClientCommand("Acme Client v2", "contact@acme.tn"), CancellationToken.None);
        Assert.NotEqual(client.Id, recreated.Id);
    }

    [Fact]
    public async Task SetUserStatus_ShouldForbidSelfDeactivation_AndAllowDeactivatingStaff()
    {
        using var fixture = new FacturioTestFixture();

        var registerHandler = new RegisterTenantCommandHandler(
            fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock);

        var tenant = await registerHandler.Handle(
            new RegisterTenantCommand("Tech Corp", "boss@tech.tn", "Password123", "Boss", "One"),
            CancellationToken.None);

        fixture.CurrentUser.SetContext(tenant.Tenant.Id, tenant.User.Id, UserRole.TenantAdmin);

        var createUser = new CreateUserCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.PasswordHasher, fixture.AuditService);
        var setStatus = new SetUserStatusCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService);

        // Interdiction d'auto-désactivation
        await Assert.ThrowsAsync<DomainException>(() =>
            setStatus.Handle(new SetUserStatusCommand(tenant.User.Id, false), CancellationToken.None));

        // Création et désactivation d'un Staff
        var staff = await createUser.Handle(
            new CreateUserCommand("Nadia", "S", "nadia@tech.tn", "Password123", UserRole.Staff),
            CancellationToken.None);

        var deactivated = await setStatus.Handle(
            new SetUserStatusCommand(staff.Id, false), CancellationToken.None);

        Assert.False(deactivated.IsActive);
    }
}
