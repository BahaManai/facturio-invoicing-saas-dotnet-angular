using System.Globalization;
using Facturio.Application.Common.Interfaces;

namespace Facturio.Infrastructure.Services.Ai;

public static class FallbackTreasuryAnalyzer
{
    private static readonly CultureInfo FrenchCulture = CultureInfo.GetCultureInfo("fr-FR");

    public static TreasuryAnalysisResult Analyze(TreasuryAnalysisContext ctx)
    {
        var score = ComputeHealthScore(ctx);
        var label = ResolveHealthLabel(score);

        var insights = new List<string>();
        var actions = new List<TreasuryActionItem>();

        if (ctx.TotalInvoiced <= 0m)
        {
            insights.Add("Aucune facture comptabilisée pour le moment sur cet espace.");
            insights.Add($"Taux de conversion devis actuel : {ctx.QuoteConversionRatePercent:0.#} % ({ctx.SentQuotesCount} devis en attente).");
            insights.Add("Émettez vos premières factures pour activer le suivi des encaissements et la prévision de trésorerie.");

            actions.Add(new TreasuryActionItem(
                "Créer votre première facture",
                "Émettez une facture ou convertissez un devis accepté pour démarrer le suivi d'encaissement.",
                "High",
                "/app/invoices/new"));
            actions.Add(new TreasuryActionItem(
                "Préparer un devis commercial",
                "Envoyez une proposition chiffrée avec lien Portail Client pour accélérer la signature.",
                "Medium",
                "/app/quotes/new"));
            actions.Add(new TreasuryActionItem(
                "Configurer vos exports comptables",
                "Vérifiez votre ventilation TVA et vos paramètres fiscaux avant vos premières déclarations.",
                "Normal",
                "/app/accounting"));

            return new TreasuryAnalysisResult(
                HealthScore: score,
                HealthLabel: label,
                Summary: $"{ctx.CompanyName} est en phase de démarrage : aucune facture émise n'est encore enregistrée.",
                KeyInsights: insights,
                PriorityActions: actions,
                IsAiGenerated: false,
                ProviderUsed: "FallbackTreasuryAnalyzer");
        }

        var collectionPercent = Math.Round(ctx.TotalCollected * 100m / ctx.TotalInvoiced, 1, MidpointRounding.AwayFromZero);
        var overdueSharePercent = Math.Round(ctx.TotalOverdueAmount * 100m / ctx.TotalInvoiced, 1, MidpointRounding.AwayFromZero);

        insights.Add(
            $"Taux d'encaissement global de {collectionPercent:0.#} % ({FormatMoney(ctx.TotalCollected, ctx.Currency)} encaissés sur {FormatMoney(ctx.TotalInvoiced, ctx.Currency)} facturés).");

        if (ctx.TotalOverdueAmount > 0m)
        {
            insights.Add(
                $"Les impayés en retard représentent {FormatMoney(ctx.TotalOverdueAmount, ctx.Currency)} ({overdueSharePercent:0.#} % du CA facturé) sur {ctx.OverdueInvoicesCount} facture(s).");
        }
        else
        {
            insights.Add("Aucun impayé en retard détecté : la discipline d'encaissement est maîtrisée.");
        }

        insights.Add(
            $"Encours non échu + en retard : {FormatMoney(ctx.TotalOutstanding, ctx.Currency)} · Conversion devis : {ctx.QuoteConversionRatePercent:0.#} %.");

        // Prioritized actions
        if (ctx.UrgentOverdueInvoices.Count > 0)
        {
            var top = ctx.UrgentOverdueInvoices[0];
            actions.Add(new TreasuryActionItem(
                $"Relancer en priorité {top.InvoiceNumber} ({top.ClientName})",
                $"Reste dû de {FormatMoney(top.RemainingAmount, ctx.Currency)} avec {top.DaysOverdue} jour(s) de retard.",
                "High",
                $"/app/invoices/{top.InvoiceId}"));
        }

        if (ctx.PendingReminderDraftsCount > 0)
        {
            actions.Add(new TreasuryActionItem(
                $"Valider {ctx.PendingReminderDraftsCount} relance(s) en attente",
                "Des brouillons de relance sont prêts à être vérifiés et envoyés avec le PDF joint.",
                "High",
                "/app/reminders"));
        }
        else if (ctx.OverdueInvoicesCount > 0)
        {
            actions.Add(new TreasuryActionItem(
                "Lancer un scan des impayés",
                "Générez automatiquement les relances graduées (J+3 / J+15 / J+30) pour vos factures échues.",
                "High",
                "/app/reminders"));
        }

        if (ctx.AcceptedQuotesCount > 0)
        {
            actions.Add(new TreasuryActionItem(
                $"Convertir {ctx.AcceptedQuotesCount} devis accepté(s) en facture",
                "Transformez immédiatement vos devis signés en factures pour accélérer l'entrée de trésorerie.",
                "Medium",
                "/app/quotes"));
        }
        else if (ctx.SentQuotesCount > 0)
        {
            actions.Add(new TreasuryActionItem(
                $"Suivre {ctx.SentQuotesCount} devis envoyé(s)",
                "Relancez vos clients ayant reçu un lien Portail Client afin d'améliorer votre taux de conversion.",
                "Medium",
                "/app/quotes"));
        }

        if (actions.Count < 3)
        {
            actions.Add(new TreasuryActionItem(
                "Préparer votre synthèse TVA & Exports",
                "Contrôlez la ventilation TVA par taux et téléchargez vos journaux CSV comptables.",
                "Normal",
                "/app/accounting"));
        }

        var summary = score switch
        {
            >= 80 => $"Trésorerie solide pour {ctx.CompanyName} ({collectionPercent:0.#} % encaissés) avec un risque d'impayé très faible.",
            >= 60 => $"Situation financière saine ({collectionPercent:0.#} % encaissés), mais {FormatMoney(ctx.TotalOutstanding, ctx.Currency)} restent à sécuriser.",
            >= 40 => $"Vigilance recommandée : {FormatMoney(ctx.TotalOverdueAmount, ctx.Currency)} d'impayés en retard pèsent sur le cash-flow.",
            _ => $"Tension de trésorerie détectée : accélérez immédiatement le recouvrement des {ctx.OverdueInvoicesCount} facture(s) en retard."
        };

        return new TreasuryAnalysisResult(
            HealthScore: score,
            HealthLabel: label,
            Summary: summary,
            KeyInsights: insights.Take(3).ToList(),
            PriorityActions: actions.Take(3).ToList(),
            IsAiGenerated: false,
            ProviderUsed: "FallbackTreasuryAnalyzer");
    }

    public static int ComputeHealthScore(TreasuryAnalysisContext ctx)
    {
        if (ctx.TotalInvoiced <= 0m)
            return 75;

        var collectionRatio = Math.Clamp(ctx.TotalCollected / ctx.TotalInvoiced, 0m, 1m);
        var overdueRatio = Math.Clamp(ctx.TotalOverdueAmount / ctx.TotalInvoiced, 0m, 1m);

        var collectionScore = collectionRatio * 45m;
        var overdueScore = (1m - Math.Min(1m, overdueRatio * 1.6m)) * 35m;
        var conversionScore = ctx.QuoteConversionRatePercent > 0m
            ? Math.Min(1m, ctx.QuoteConversionRatePercent / 60m) * 20m
            : 12m;

        return Math.Clamp((int)Math.Round(collectionScore + overdueScore + conversionScore, MidpointRounding.AwayFromZero), 0, 100);
    }

    public static string ResolveHealthLabel(int score) => score switch
    {
        >= 80 => "Excellente",
        >= 60 => "Saine",
        >= 40 => "À surveiller",
        _ => "Tension trésorerie"
    };

    private static string FormatMoney(decimal amount, string currency)
    {
        var decimals = string.Equals(currency, "TND", StringComparison.OrdinalIgnoreCase) ? 3 : 2;
        return $"{amount.ToString($"N{decimals}", FrenchCulture)} {currency}";
    }
}
