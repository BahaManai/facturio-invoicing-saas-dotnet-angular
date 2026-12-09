using Facturio.Application.Common.Interfaces;
using Facturio.Application.Features.Tenants.Dtos;
using Facturio.Domain.Entities;
using Facturio.Domain.Exceptions;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Application.Features.Tenants.Commands.UploadTenantLogo;

public sealed record UploadTenantLogoCommand(
    byte[] Content,
    string? FileName) : IRequest<TenantDto>;

public sealed class UploadTenantLogoCommandHandler(
    IApplicationDbContext dbContext,
    ITenantContext tenantContext,
    ICurrentUserService currentUserService,
    ITenantLogoStorage logoStorage,
    IDateTimeProvider dateTimeProvider,
    IAuditService auditService)
    : IRequestHandler<UploadTenantLogoCommand, TenantDto>
{
    public const int MaxLogoBytes = 2 * 1024 * 1024; // 2 Mo

    public async Task<TenantDto> Handle(UploadTenantLogoCommand request, CancellationToken cancellationToken)
    {
        if (request.Content is null || request.Content.Length == 0)
            throw new DomainException("Veuillez sélectionner un fichier image valide.");

        if (request.Content.Length > MaxLogoBytes)
            throw new DomainException("Le logo ne doit pas dépasser 2 Mo.");

        var detectedExtension = DetectImageExtension(request.Content)
            ?? throw new DomainException("Format d'image non supporté. Utilisez un fichier PNG, JPEG ou WebP valide.");

        var tenantId = tenantContext.GetRequiredTenantId();

        var tenant = await dbContext.Tenants
            .FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken)
            ?? throw new NotFoundException(nameof(Tenant), tenantId);

        var previousStorageKey = tenant.LogoStorageKey;
        var newStorageKey = await logoStorage.SaveAsync(tenantId, request.Content, detectedExtension, cancellationToken);

        try
        {
            tenant.SetLogo(newStorageKey, dateTimeProvider.UtcNow);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            await logoStorage.DeleteAsync(newStorageKey, cancellationToken);
            throw;
        }

        if (!string.IsNullOrWhiteSpace(previousStorageKey) &&
            !string.Equals(previousStorageKey, newStorageKey, StringComparison.Ordinal))
        {
            await logoStorage.DeleteAsync(previousStorageKey, cancellationToken);
        }

        await auditService.LogAsync(
            tenantId,
            currentUserService.UserId,
            "TenantLogoUpdated",
            nameof(Tenant),
            tenant.Id,
            new { fileName = request.FileName, format = detectedExtension.TrimStart('.'), sizeBytes = request.Content.Length },
            cancellationToken);

        return tenant.ToDto();
    }

    public static string? DetectImageExtension(ReadOnlySpan<byte> bytes)
    {
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes.Length >= 8 &&
            bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return ".png";
        }

        // JPEG: FF D8 FF
        if (bytes.Length >= 3 &&
            bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return ".jpg";
        }

        // WebP: RIFF....WEBP
        if (bytes.Length >= 12 &&
            bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            return ".webp";
        }

        return null;
    }
}
