using Facturio.Domain.Entities;
using Facturio.Domain.Enums;

namespace Facturio.Application.Features.Reminders.Dtos;

public sealed record ReminderDto(
    Guid Id,
    Guid InvoiceId,
    string InvoiceNumber,
    string ClientName,
    ReminderLevel Level,
    int DaysOverdue,
    string Channel,
    string RecipientEmail,
    string Subject,
    string GeneratedContent,
    bool IsAiGenerated,
    ReminderStatus Status,
    DateTimeOffset? SentAt,
    Guid? SentByUserId,
    string? ErrorMessage,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public static class ReminderMappings
{
    public static ReminderDto ToDto(this Reminder reminder) => new(
        reminder.Id,
        reminder.InvoiceId,
        reminder.Invoice?.InvoiceNumber ?? string.Empty,
        reminder.Invoice?.Client?.CompanyName ?? string.Empty,
        reminder.Level,
        reminder.DaysOverdue,
        reminder.Channel,
        reminder.RecipientEmail,
        reminder.Subject,
        reminder.GeneratedContent,
        reminder.IsAiGenerated,
        reminder.Status,
        reminder.SentAt,
        reminder.SentByUserId,
        reminder.ErrorMessage,
        reminder.CreatedAt,
        reminder.UpdatedAt);
}
