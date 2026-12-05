using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Reminder : AuditableEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid InvoiceId { get; private set; }
    public ReminderLevel Level { get; private set; }
    public int DaysOverdue { get; private set; }
    public string Channel { get; private set; } = "Email";
    public string RecipientEmail { get; private set; } = string.Empty;
    public string Subject { get; private set; } = string.Empty;
    public string GeneratedContent { get; private set; } = string.Empty;
    public bool IsAiGenerated { get; private set; }
    public ReminderStatus Status { get; private set; } = ReminderStatus.Draft;
    public DateTimeOffset? SentAt { get; private set; }
    public Guid? SentByUserId { get; private set; }
    public string? ErrorMessage { get; private set; }

    public Invoice Invoice { get; private set; } = null!;

    private Reminder()
    {
    }

    public static Reminder CreateDraft(
        Guid tenantId,
        Guid invoiceId,
        ReminderLevel level,
        int daysOverdue,
        string recipientEmail,
        string subject,
        string generatedContent,
        bool isAiGenerated)
    {
        if (tenantId == Guid.Empty || invoiceId == Guid.Empty)
            throw new DomainException("TenantId et InvoiceId sont requis pour une relance.");

        if (daysOverdue < 0)
            throw new DomainException("Le nombre de jours de retard ne peut pas être négatif.");

        if (string.IsNullOrWhiteSpace(recipientEmail))
            throw new DomainException("L'adresse e-mail du destinataire est requise.");

        if (string.IsNullOrWhiteSpace(subject))
            throw new DomainException("L'objet de la relance est requis.");

        if (string.IsNullOrWhiteSpace(generatedContent))
            throw new DomainException("Le contenu de la relance est requis.");

        return new Reminder
        {
            TenantId = tenantId,
            InvoiceId = invoiceId,
            Level = level,
            DaysOverdue = daysOverdue,
            Channel = "Email",
            RecipientEmail = recipientEmail.Trim().ToLowerInvariant(),
            Subject = subject.Trim(),
            GeneratedContent = generatedContent.Trim(),
            IsAiGenerated = isAiGenerated,
            Status = ReminderStatus.Draft
        };
    }

    public void UpdateDraft(string subject, string content)
    {
        if (Status == ReminderStatus.Sent)
            throw new ConflictException("Une relance déjà envoyée ne peut plus être modifiée.");

        if (string.IsNullOrWhiteSpace(subject))
            throw new DomainException("L'objet de la relance est requis.");

        if (string.IsNullOrWhiteSpace(content))
            throw new DomainException("Le contenu de la relance est requis.");

        Subject = subject.Trim();
        GeneratedContent = content.Trim();
        Status = ReminderStatus.Draft;
        ErrorMessage = null;
    }

    public void MarkAsSent(Guid? sentByUserId, DateTimeOffset utcNow)
    {
        if (Status == ReminderStatus.Sent)
            throw new ConflictException("Cette relance a déjà été envoyée.");

        Status = ReminderStatus.Sent;
        SentAt = utcNow;
        SentByUserId = sentByUserId;
        ErrorMessage = null;
    }

    public void MarkAsFailed(string errorMessage)
    {
        if (Status == ReminderStatus.Sent)
            throw new ConflictException("Impossible de marquer en échec une relance déjà envoyée.");

        Status = ReminderStatus.Failed;
        ErrorMessage = string.IsNullOrWhiteSpace(errorMessage)
            ? "Échec lors de l'envoi de l'e-mail."
            : errorMessage.Trim()[..Math.Min(errorMessage.Trim().Length, 1000)];
    }
}
