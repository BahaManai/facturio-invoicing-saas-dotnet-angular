using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;
using Xunit;

namespace Facturio.Domain.Tests;

public sealed class ReminderDomainTests
{
    [Fact]
    public void Reminder_Lifecycle_ShouldProtectSentRemindersFromEdits()
    {
        var now = new DateTimeOffset(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);
        var reminder = Reminder.CreateDraft(
            Guid.NewGuid(),
            Guid.NewGuid(),
            ReminderLevel.Friendly,
            daysOverdue: 5,
            recipientEmail: "Client@Test.TN",
            subject: "Rappel facture FAC-2026-0001",
            generatedContent: "Bonjour, votre facture arrive à échéance...",
            isAiGenerated: true);

        Assert.Equal(ReminderStatus.Draft, reminder.Status);
        Assert.Equal("client@test.tn", reminder.RecipientEmail);
        Assert.True(reminder.IsAiGenerated);

        reminder.UpdateDraft("Rappel courtois FAC-2026-0001", "Contenu ajusté manuellement.");
        Assert.Equal("Rappel courtois FAC-2026-0001", reminder.Subject);

        reminder.MarkAsFailed("SMTP timeout");
        Assert.Equal(ReminderStatus.Failed, reminder.Status);
        Assert.Equal("SMTP timeout", reminder.ErrorMessage);

        // Relance en échec reste modifiable et renvoyable
        reminder.UpdateDraft("Nouvel objet", "Contenu corrigé");
        Assert.Equal(ReminderStatus.Draft, reminder.Status);
        Assert.Null(reminder.ErrorMessage);

        var senderUserId = Guid.NewGuid();
        reminder.MarkAsSent(senderUserId, now);
        Assert.Equal(ReminderStatus.Sent, reminder.Status);
        Assert.Equal(now, reminder.SentAt);
        Assert.Equal(senderUserId, reminder.SentByUserId);

        // Interdit de modifier ou renvoyer une relance déjà envoyée
        Assert.Throws<ConflictException>(() => reminder.UpdateDraft("Hack", "Hack"));
        Assert.Throws<ConflictException>(() => reminder.MarkAsSent(senderUserId, now));
        Assert.Throws<ConflictException>(() => reminder.MarkAsFailed("Error"));
    }
}
