using Facturio.Application.Common.Interfaces;
using Microsoft.Extensions.Options;

namespace Facturio.Infrastructure.Services.Storage;

public sealed class LocalTenantLogoStorage(IOptions<StorageOptions> options) : ITenantLogoStorage
{
    private readonly string _rootDirectory = Path.GetFullPath(
        string.IsNullOrWhiteSpace(options.Value.UploadsPath)
            ? "uploads/logos"
            : options.Value.UploadsPath);

    public async Task<string> SaveAsync(
        Guid tenantId,
        byte[] content,
        string fileExtension,
        CancellationToken cancellationToken = default)
    {
        var normalizedExt = NormalizeExtension(fileExtension);
        Directory.CreateDirectory(_rootDirectory);

        var storageKey = $"{tenantId:N}_{Guid.NewGuid():N}{normalizedExt}";
        var fullPath = ResolveSafePath(storageKey);

        await File.WriteAllBytesAsync(fullPath, content, cancellationToken);
        return storageKey;
    }

    public async Task<StoredLogoFile?> ReadAsync(
        string storageKey,
        CancellationToken cancellationToken = default)
    {
        var fullPath = TryResolveSafePath(storageKey);
        if (fullPath is null || !File.Exists(fullPath))
            return null;

        var bytes = await File.ReadAllBytesAsync(fullPath, cancellationToken);
        return new StoredLogoFile(bytes, ResolveContentType(fullPath));
    }

    public byte[]? TryReadBytes(string storageKey)
    {
        var fullPath = TryResolveSafePath(storageKey);
        if (fullPath is null || !File.Exists(fullPath))
            return null;

        try
        {
            return File.ReadAllBytes(fullPath);
        }
        catch (IOException)
        {
            return null;
        }
        catch (UnauthorizedAccessException)
        {
            return null;
        }
    }

    public Task DeleteAsync(string storageKey, CancellationToken cancellationToken = default)
    {
        var fullPath = TryResolveSafePath(storageKey);
        if (fullPath is not null && File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }

        return Task.CompletedTask;
    }

    private string ResolveSafePath(string storageKey)
    {
        var path = TryResolveSafePath(storageKey)
            ?? throw new InvalidOperationException("Clé de stockage de logo invalide.");
        return path;
    }

    private string? TryResolveSafePath(string storageKey)
    {
        if (string.IsNullOrWhiteSpace(storageKey))
            return null;

        var fileName = Path.GetFileName(storageKey);
        if (!string.Equals(fileName, storageKey, StringComparison.Ordinal) || storageKey.Contains("..", StringComparison.Ordinal))
            return null;

        var fullPath = Path.GetFullPath(Path.Combine(_rootDirectory, fileName));
        var normalizedRoot = _rootDirectory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
            + Path.DirectorySeparatorChar;

        return fullPath.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase)
            ? fullPath
            : null;
    }

    private static string NormalizeExtension(string fileExtension)
    {
        var ext = fileExtension.Trim().ToLowerInvariant();
        if (!ext.StartsWith('.'))
            ext = "." + ext;

        return ext switch
        {
            ".png" or ".jpg" or ".jpeg" or ".webp" => ext == ".jpeg" ? ".jpg" : ext,
            _ => throw new InvalidOperationException("Extension de logo non supportée.")
        };
    }

    private static string ResolveContentType(string path) =>
        Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".webp" => "image/webp",
            _ => "application/octet-stream"
        };
}
