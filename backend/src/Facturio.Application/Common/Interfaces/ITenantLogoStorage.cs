namespace Facturio.Application.Common.Interfaces;

public sealed record StoredLogoFile(byte[] Content, string ContentType);

public interface ITenantLogoStorage
{
    Task<string> SaveAsync(
        Guid tenantId,
        byte[] content,
        string fileExtension,
        CancellationToken cancellationToken = default);

    Task<StoredLogoFile?> ReadAsync(
        string storageKey,
        CancellationToken cancellationToken = default);

    byte[]? TryReadBytes(string storageKey);

    Task DeleteAsync(
        string storageKey,
        CancellationToken cancellationToken = default);
}
