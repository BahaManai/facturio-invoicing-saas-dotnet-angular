namespace Facturio.Infrastructure.Services.Storage;

public sealed class StorageOptions
{
    public const string SectionName = "Storage";

    public string UploadsPath { get; set; } = "uploads/logos";
}
