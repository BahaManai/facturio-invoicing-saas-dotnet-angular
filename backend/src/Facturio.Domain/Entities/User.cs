using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class User : AuditableEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public string FirstName { get; private set; } = string.Empty;
    public string LastName { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public UserRole Role { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset? LastLoginAt { get; private set; }

    public Tenant Tenant { get; private set; } = null!;

    public string FullName => $"{FirstName} {LastName}".Trim();

    private User()
    {
    }

    public static User Create(
        Guid tenantId,
        string firstName,
        string lastName,
        string email,
        string passwordHash,
        UserRole role)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        if (string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName))
            throw new DomainException("Le prénom et le nom sont requis.");

        if (string.IsNullOrWhiteSpace(email))
            throw new DomainException("L'adresse e-mail est requise.");

        if (string.IsNullOrWhiteSpace(passwordHash))
            throw new DomainException("Le mot de passe haché est requis.");

        return new User
        {
            TenantId = tenantId,
            FirstName = firstName.Trim(),
            LastName = lastName.Trim(),
            Email = email.Trim().ToLowerInvariant(),
            PasswordHash = passwordHash,
            Role = role,
            IsActive = true
        };
    }

    public void RecordLogin(DateTimeOffset utcNow)
    {
        LastLoginAt = utcNow;
    }

    public void SetActive(bool isActive)
    {
        IsActive = isActive;
    }

    public void ChangeRole(UserRole role)
    {
        Role = role;
    }
}
