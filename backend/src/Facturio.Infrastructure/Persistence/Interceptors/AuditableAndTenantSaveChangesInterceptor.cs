using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Facturio.Infrastructure.Persistence.Interceptors;

public sealed class AuditableAndTenantSaveChangesInterceptor(
    ITenantContext tenantContext,
    IDateTimeProvider dateTimeProvider)
    : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        ApplyConventions(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        ApplyConventions(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void ApplyConventions(DbContext? context)
    {
        if (context is null)
            return;

        var now = dateTimeProvider.UtcNow;

        foreach (var entry in context.ChangeTracker.Entries<AuditableEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
                entry.Property(e => e.CreatedAt).IsModified = false;
            }
        }

        foreach (var entry in context.ChangeTracker.Entries<ITenantEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.TenantId == Guid.Empty)
                {
                    if (!tenantContext.HasTenant)
                        throw new UnauthorizedException("Impossible d'enregistrer une entité multi-tenant sans contexte Tenant actif.");

                    entry.Entity.TenantId = tenantContext.TenantId!.Value;
                }
            }
            else if (entry.State == EntityState.Modified)
            {
                var originalTenantId = entry.Property(nameof(ITenantEntity.TenantId)).OriginalValue as Guid?;
                if (originalTenantId.HasValue && originalTenantId.Value != entry.Entity.TenantId)
                    throw new ForbiddenException("La modification du TenantId d'une entité existante est interdite.");

                entry.Property(nameof(ITenantEntity.TenantId)).IsModified = false;
            }
        }

        foreach (var entry in context.ChangeTracker.Entries<ISoftDeletable>())
        {
            if (entry.State == EntityState.Deleted)
            {
                entry.State = EntityState.Modified;
                entry.Entity.IsDeleted = true;
                entry.Entity.DeletedAt = now;

                if (entry.Entity is AuditableEntity auditable)
                    auditable.UpdatedAt = now;
            }
        }
    }
}
