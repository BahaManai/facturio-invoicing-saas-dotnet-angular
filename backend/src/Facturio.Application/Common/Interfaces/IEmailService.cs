namespace Facturio.Application.Common.Interfaces;

public sealed record EmailAttachment(
    string FileName,
    string ContentType,
    byte[] Content);

public sealed record EmailMessage(
    string ToEmail,
    string? ToName,
    string Subject,
    string HtmlBody,
    string? PlainTextBody = null,
    IReadOnlyList<EmailAttachment>? Attachments = null);

public interface IEmailService
{
    string PublicPortalBaseUrl { get; }
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken = default);
}
