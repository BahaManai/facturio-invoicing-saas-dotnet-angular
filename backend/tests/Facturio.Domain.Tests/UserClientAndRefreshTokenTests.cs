using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Domain.Tests;

public sealed class UserClientAndRefreshTokenTests
{
    [Fact]
    public void RefreshToken_Lifecycle_ShouldTrackExpirationAndRevocation()
    {
        var createdAt = new DateTimeOffset(2026, 12, 4, 10, 0, 0, TimeSpan.Zero);
        var expiresAt = createdAt.AddDays(7);

        var token = RefreshToken.Create(Guid.NewGuid(), Guid.NewGuid(), "HASH123", expiresAt, createdAt);

        Assert.True(token.IsActive(createdAt.AddDays(1)));
        Assert.False(token.IsActive(expiresAt));

        token.Revoke(createdAt.AddHours(2), "HASH456");

        Assert.True(token.IsRevoked);
        Assert.False(token.IsActive(createdAt.AddHours(3)));
        Assert.Equal("HASH456", token.ReplacedByTokenHash);
    }

    [Fact]
    public void User_CreateAndDeactivate_ShouldWork()
    {
        var user = User.Create(Guid.NewGuid(), " Baha ", " Manai ", "Baha@Facturio.IO", "hash", UserRole.TenantAdmin);

        Assert.Equal("Baha Manai", user.FullName);
        Assert.Equal("baha@facturio.io", user.Email);
        Assert.True(user.IsActive);

        user.SetActive(false);
        Assert.False(user.IsActive);
    }

    [Fact]
    public void Client_Create_ShouldRejectNegativePaymentTerms()
    {
        Assert.Throws<DomainException>(() =>
            Client.Create(Guid.NewGuid(), "Client SARL", "client@test.tn", defaultPaymentTermsDays: -5));
    }
}
