namespace Facturio.Infrastructure.Services.Email;

public sealed class SmtpOptions
{
    public const string SectionName = "Smtp";

    public bool Enabled { get; init; } = true;
    public string Host { get; init; } = "localhost";
    public int Port { get; init; } = 1025;
    public bool UseSsl { get; init; }
    public string? Username { get; init; }
    public string? Password { get; init; }
    public string SenderEmail { get; init; } = "no-reply@facturio.local";
    public string SenderName { get; init; } = "Facturio";
    public string PublicPortalBaseUrl { get; init; } = "http://localhost:4200/portal";
}
