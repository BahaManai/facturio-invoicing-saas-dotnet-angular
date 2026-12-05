using System.Globalization;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Enums;

namespace Facturio.Infrastructure.Services.Ai;

public static class FallbackReminderTemplateGenerator
{
    private static readonly CultureInfo FrenchCulture = CultureInfo.GetCultureInfo("fr-FR");

    public static GeneratedReminderResult Generate(ReminderGenerationContext ctx)
    {
        var decimals = string.Equals(ctx.Currency, "TND", StringComparison.OrdinalIgnoreCase) ? 3 : 2;
        var amountText = $"{ctx.RemainingAmount.ToString($"N{decimals}", FrenchCulture)} {ctx.Currency}";
        var dueDateText = ctx.DueDate.ToString("dd/MM/yyyy", FrenchCulture);
        var portalLine = string.IsNullOrWhiteSpace(ctx.PublicInvoiceUrl)
            ? string.Empty
            : $"\nVous pouvez consulter et télécharger votre facture ici : {ctx.PublicInvoiceUrl}\n";

        return ctx.Level switch
        {
            ReminderLevel.Friendly => new GeneratedReminderResult(
                Subject: $"Rappel courtois — Facture {ctx.InvoiceNumber} ({ctx.CompanyName})",
                Content:
                    $"Bonjour {ctx.ClientName},\n\n" +
                    $"Nous espérons que vous allez bien. Sauf erreur ou omission de notre part, la facture {ctx.InvoiceNumber}, échue depuis le {dueDateText} ({ctx.DaysOverdue} jour(s) de retard), reste à ce jour impayée pour un montant de {amountText}.\n" +
                    portalLine +
                    $"\nSi votre règlement a déjà été effectué récemment, merci de ne pas tenir compte de ce message. Dans le cas contraire, nous vous remercions par avance de bien vouloir régulariser cette facture.\n\n" +
                    $"Cordialement,\n{ctx.CompanyName}",
                IsAiGenerated: false,
                ProviderUsed: "FallbackTemplate"),

            ReminderLevel.Formal => new GeneratedReminderResult(
                Subject: $"Relance — Facture échue {ctx.InvoiceNumber} ({ctx.DaysOverdue} jours de retard)",
                Content:
                    $"Bonjour {ctx.ClientName},\n\n" +
                    $"Malgré notre précédent rappel, nous constatons que le règlement de la facture {ctx.InvoiceNumber}, arrivée à échéance le {dueDateText} ({ctx.DaysOverdue} jours de retard), ne nous est toujours pas parvenu.\n\n" +
                    $"Le solde restant dû s'élève à {amountText}.\n" +
                    portalLine +
                    $"\nNous vous prions de bien vouloir procéder au règlement sous 5 jours ouvrés et de nous transmettre votre justificatif de paiement. En cas de difficulté ou de question relative à cette facture, merci de nous contacter rapidement.\n\n" +
                    $"Cordialement,\nLe service comptabilité — {ctx.CompanyName}",
                IsAiGenerated: false,
                ProviderUsed: "FallbackTemplate"),

            ReminderLevel.FinalNotice => new GeneratedReminderResult(
                Subject: $"Dernier rappel avant recouvrement — Facture {ctx.InvoiceNumber}",
                Content:
                    $"Madame, Monsieur ({ctx.ClientName}),\n\n" +
                    $"À ce jour, la facture {ctx.InvoiceNumber} échue depuis le {dueDateText} accuse un retard de {ctx.DaysOverdue} jours. Le montant restant dû de {amountText} demeure impayé malgré nos relances précédentes.\n" +
                    portalLine +
                    $"\nNous vous demandons expressément de régulariser la totalité de cette somme dans un délai maximum de 72 heures à compter de la réception de ce message. À défaut de règlement ou de prise de contact immédiate de votre part, nous serons contraints d'engager les démarches de recouvrement appropriées.\n\n" +
                    $"Veuillez agréer nos salutations distinguées,\nLa direction financière — {ctx.CompanyName}",
                IsAiGenerated: false,
                ProviderUsed: "FallbackTemplate"),

            _ => Generate(ctx with { Level = ReminderLevel.Friendly })
        };
    }
}
