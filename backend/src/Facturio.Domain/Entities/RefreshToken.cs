using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class RefreshToken : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid UserId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public string? ReplacedByTokenHash { get; private set; }

    public User User { get; private set; } = null!;

    private RefreshToken()
    {
    }

    public static RefreshToken Create(
        Guid tenantId,
        Guid userId,
        string tokenHash,
        DateTimeOffset expiresAt,
        DateTimeOffset createdAt)
    {
        if (tenantId == Guid.Empty || userId == Guid.Empty)
            throw new DomainException("TenantId et UserId sont requis pour un refresh token.");

        if (string.IsNullOrWhiteSpace(tokenHash))
            throw new DomainException("Le hash du refresh token est requis.");

        if (expiresAt <= createdAt)
            throw new DomainException("La date d'expiration doit être postérieure à la date de création.");

        return new RefreshToken
        {
            TenantId = tenantId,
            UserId = userId,
            TokenHash = tokenHash,
            ExpiresAt = expiresAt,
            CreatedAt = createdAt
        };
    }

    public bool IsExpired(DateTimeOffset utcNow) => utcNow >= ExpiresAt;
    public bool IsRevoked => RevokedAt.HasValue;
    public bool IsActive(DateTimeOffset utcNow) => !IsRevoked && !IsExpired(utcNow);

    public void Revoke(DateTimeOffset utcNow, string? replacedByTokenHash = null)
    {
        RevokedAt = utcNow;
        ReplacedByTokenHash = replacedByTokenHash;
    }
}
