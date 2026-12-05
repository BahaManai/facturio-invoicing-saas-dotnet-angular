using System.Text.Json;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Facturio.Infrastructure.Services.Jobs;

public sealed class OverdueInvoiceScanner(
    IApplicationDbContext dbContext,
    IAiService aiService,
    IEmailService emailService,
    IDateTimeProvider dateTimeProvider,
    ILogger<OverdueInvoiceScanner> logger)
    : IOverdueInvoiceScanner
{
    public async Task<OverdueScanSummary> ScanAsync(
        Guid? tenantIdFilter = null,
        CancellationToken cancellationToken = default)
    {
        var now = dateTimeProvider.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        // 1. Détecter les factures arrivées à échéance et les passer en Overdue
        var dueInvoicesQuery = dbContext.Invoices
            .IgnoreQueryFilters()
            .Include(i => i.Tenant)
            .Include(i => i.Client)
            .Where(i => i.Tenant.IsActive &&
                        (i.Status == InvoiceStatus.Issued || i.Status == InvoiceStatus.PartiallyPaid) &&
                        i.DueDate < today);

        if (tenantIdFilter.HasValue)
            dueInvoicesQuery = dueInvoicesQuery.Where(i => i.TenantId == tenantIdFilter.Value);

        var newlyOverdueInvoices = await dueInvoicesQuery.ToListAsync(cancellationToken);
        var invoicesMarkedOverdue = 0;

        foreach (var invoice in newlyOverdueInvoices)
        {
            invoice.MarkAsOverdue(today);
            if (invoice.Status == InvoiceStatus.Overdue)
            {
                invoicesMarkedOverdue++;
                dbContext.AuditLogs.Add(AuditLog.Create(
                    invoice.TenantId,
                    userId: null,
                    action: "InvoiceMarkedOverdue",
                    entityName: nameof(Invoice),
                    entityId: invoice.Id,
                    detailsJson: JsonSerializer.Serialize(new { invoice.InvoiceNumber, invoice.DueDate, invoice.RemainingAmount }),
                    occurredAt: now));
            }
        }

        if (invoicesMarkedOverdue > 0)
            await dbContext.SaveChangesAsync(cancellationToken);

        // 2. Générer automatiquement les brouillons de relance gradués (J+3 / J+15 / J+30) manquants
        var overdueQuery = dbContext.Invoices
            .IgnoreQueryFilters()
            .Include(i => i.Tenant)
            .Include(i => i.Client)
            .Where(i => i.Tenant.IsActive && i.Status == InvoiceStatus.Overdue);

        if (tenantIdFilter.HasValue)
            overdueQuery = overdueQuery.Where(i => i.TenantId == tenantIdFilter.Value);

        var overdueInvoices = await overdueQuery.ToListAsync(cancellationToken);
        var overdueIds = overdueInvoices.Select(i => i.Id).ToList();

        var existingReminders = overdueIds.Count == 0
            ? new HashSet<(Guid InvoiceId, ReminderLevel Level)>()
            : (await dbContext.Reminders
                .IgnoreQueryFilters()
                .Where(r => overdueIds.Contains(r.InvoiceId))
                .Select(r => new { r.InvoiceId, r.Level })
                .ToListAsync(cancellationToken))
                .Select(x => (x.InvoiceId, x.Level))
                .ToHashSet();

        var remindersDrafted = 0;

        foreach (var invoice in overdueInvoices)
        {
            var daysOverdue = today.DayNumber - invoice.DueDate.DayNumber;
            var targetLevel = ResolveTargetLevel(daysOverdue);
            if (!targetLevel.HasValue)
                continue;

            if (existingReminders.Contains((invoice.Id, targetLevel.Value)))
                continue;

            var publicUrl = string.IsNullOrWhiteSpace(invoice.PublicToken)
                ? null
                : $"{emailService.PublicPortalBaseUrl}/invoices/{invoice.PublicToken}";

            var generated = await aiService.GenerateReminderDraftAsync(
                new ReminderGenerationContext(
                    invoice.Tenant.Name,
                    invoice.Client.ContactName ?? invoice.Client.CompanyName,
                    invoice.InvoiceNumber,
                    invoice.Currency,
                    invoice.TotalAmount,
                    invoice.RemainingAmount,
                    invoice.DueDate,
                    daysOverdue,
                    targetLevel.Value,
                    publicUrl),
                cancellationToken);

            var reminder = Reminder.CreateDraft(
                invoice.TenantId,
                invoice.Id,
                targetLevel.Value,
                daysOverdue,
                invoice.Client.Email,
                generated.Subject,
                generated.Content,
                generated.IsAiGenerated);

            dbContext.Reminders.Add(reminder);
            existingReminders.Add((invoice.Id, targetLevel.Value));
            remindersDrafted++;

            dbContext.AuditLogs.Add(AuditLog.Create(
                invoice.TenantId,
                userId: null,
                action: "ReminderDraftAutoGenerated",
                entityName: nameof(Reminder),
                entityId: reminder.Id,
                detailsJson: JsonSerializer.Serialize(new
                {
                    invoice.InvoiceNumber,
                    Level = targetLevel.Value.ToString(),
                    daysOverdue,
                    generated.IsAiGenerated,
                    generated.ProviderUsed
                }),
                occurredAt: now));
        }

        // 3. Expirer automatiquement les devis envoyés dont la date de validité est dépassée
        var expiredQuotesQuery = dbContext.Quotes
            .IgnoreQueryFilters()
            .Include(q => q.Tenant)
            .Where(q => q.Tenant.IsActive &&
                        q.Status == QuoteStatus.Sent &&
                        q.ValidUntil < today);

        if (tenantIdFilter.HasValue)
            expiredQuotesQuery = expiredQuotesQuery.Where(q => q.TenantId == tenantIdFilter.Value);

        var expiredQuotes = await expiredQuotesQuery.ToListAsync(cancellationToken);
        var quotesMarkedExpired = 0;

        foreach (var quote in expiredQuotes)
        {
            quote.MarkAsExpired();
            quotesMarkedExpired++;

            dbContext.AuditLogs.Add(AuditLog.Create(
                quote.TenantId,
                userId: null,
                action: "QuoteExpired",
                entityName: nameof(Quote),
                entityId: quote.Id,
                detailsJson: JsonSerializer.Serialize(new { quote.QuoteNumber, quote.ValidUntil }),
                occurredAt: now));
        }

        if (remindersDrafted > 0 || quotesMarkedExpired > 0)
            await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Overdue scan completed (TenantFilter={TenantId}): {Overdue} invoice(s) marked Overdue, {Reminders} reminder draft(s) generated, {Expired} quote(s) expired.",
            tenantIdFilter,
            invoicesMarkedOverdue,
            remindersDrafted,
            quotesMarkedExpired);

        return new OverdueScanSummary(invoicesMarkedOverdue, remindersDrafted, quotesMarkedExpired, today);
    }

    public static ReminderLevel? ResolveTargetLevel(int daysOverdue) => daysOverdue switch
    {
        >= 30 => ReminderLevel.FinalNotice,
        >= 15 => ReminderLevel.Formal,
        >= 3 => ReminderLevel.Friendly,
        _ => null
    };
}
