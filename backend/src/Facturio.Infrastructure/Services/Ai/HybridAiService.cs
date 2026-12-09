using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Enums;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Facturio.Infrastructure.Services.Ai;

public sealed class HybridAiService(
    IHttpClientFactory httpClientFactory,
    IOptions<AiOptions> options,
    ILogger<HybridAiService> logger)
    : IAiService
{
    public const string HttpClientName = "FacturioAi";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        NumberHandling = JsonNumberHandling.AllowReadingFromString
    };

    private readonly AiOptions _options = options.Value;

    public async Task<GeneratedReminderResult> GenerateReminderDraftAsync(
        ReminderGenerationContext context,
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(_options.Provider, "Fallback", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(_options.BaseUrl))
        {
            return FallbackReminderTemplateGenerator.Generate(context);
        }

        try
        {
            var systemPrompt = "Tu es un assistant comptable B2B professionnel francophone. Réponds uniquement en JSON valide avec les clés \"subject\" et \"content\".";
            var prompt = BuildReminderPrompt(context);
            var rawJson = await InvokeConfiguredLlmAsync(systemPrompt, prompt, cancellationToken);

            var parsed = TryParseJson<AiReminderJson>(rawJson);
            if (parsed is not null &&
                !string.IsNullOrWhiteSpace(parsed.Subject) &&
                !string.IsNullOrWhiteSpace(parsed.Content))
            {
                return new GeneratedReminderResult(
                    parsed.Subject.Trim(),
                    parsed.Content.Trim(),
                    IsAiGenerated: true,
                    ProviderUsed: $"{_options.Provider}:{_options.Model}");
            }

            logger.LogWarning("AI provider {Provider} returned unparseable output; using fallback template.", _options.Provider);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(
                ex,
                "AI provider {Provider} ({BaseUrl}) unavailable for invoice {InvoiceNumber}; using fallback template.",
                _options.Provider,
                _options.BaseUrl,
                context.InvoiceNumber);
        }

        return FallbackReminderTemplateGenerator.Generate(context);
    }

    public async Task<TreasuryAnalysisResult> GenerateTreasuryAnalysisAsync(
        TreasuryAnalysisContext context,
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(_options.Provider, "Fallback", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(_options.BaseUrl))
        {
            return FallbackTreasuryAnalyzer.Analyze(context);
        }

        try
        {
            var systemPrompt =
                "Tu es un directeur financier (CFO) francophone expert en trésorerie PME B2B. " +
                "Réponds uniquement en JSON valide avec les clés exactes : " +
                "\"healthScore\" (entier 0-100), \"healthLabel\" (texte court), \"summary\" (1-2 phrases), " +
                "\"keyInsights\" (tableau de 3 constats chiffrés courts), \"priorityActions\" (tableau de 3 objets {\"title\", \"description\", \"priority\" ('High'|'Medium'|'Normal'), \"targetRoute\"}).";

            var prompt = BuildTreasuryPrompt(context);
            var rawJson = await InvokeConfiguredLlmAsync(systemPrompt, prompt, cancellationToken);
            var parsed = TryParseJson<AiTreasuryJson>(rawJson);

            if (parsed is not null &&
                !string.IsNullOrWhiteSpace(parsed.Summary) &&
                parsed.KeyInsights is { Count: > 0 })
            {
                var fallback = FallbackTreasuryAnalyzer.Analyze(context);
                var score = parsed.HealthScore.HasValue
                    ? Math.Clamp((int)Math.Round(parsed.HealthScore.Value, MidpointRounding.AwayFromZero), 0, 100)
                    : fallback.HealthScore;
                var label = !string.IsNullOrWhiteSpace(parsed.HealthLabel)
                    ? parsed.HealthLabel.Trim()
                    : FallbackTreasuryAnalyzer.ResolveHealthLabel(score);

                var insights = parsed.KeyInsights
                    .Where(s => !string.IsNullOrWhiteSpace(s))
                    .Select(s => s.Trim())
                    .Take(3)
                    .ToList();

                var allowedInvoiceRoutes = context.UrgentOverdueInvoices
                    .Select(i => $"/app/invoices/{i.InvoiceId}")
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);

                var actions = (parsed.PriorityActions ?? [])
                    .Where(a => !string.IsNullOrWhiteSpace(a.Title) && !string.IsNullOrWhiteSpace(a.Description))
                    .Take(3)
                    .Select(a => new TreasuryActionItem(
                        a.Title!.Trim(),
                        a.Description!.Trim(),
                        NormalizePriority(a.Priority),
                        SanitizeTargetRoute(a.TargetRoute, allowedInvoiceRoutes)))
                    .ToList();

                if (actions.Count == 0)
                    actions = fallback.PriorityActions.ToList();

                return new TreasuryAnalysisResult(
                    HealthScore: score,
                    HealthLabel: label,
                    Summary: parsed.Summary.Trim(),
                    KeyInsights: insights,
                    PriorityActions: actions,
                    IsAiGenerated: true,
                    ProviderUsed: $"{_options.Provider}:{_options.Model}");
            }

            logger.LogWarning("AI provider {Provider} returned unparseable treasury analysis; using fallback analyzer.", _options.Provider);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(
                ex,
                "AI provider {Provider} ({BaseUrl}) unavailable for treasury analysis; using fallback analyzer.",
                _options.Provider,
                _options.BaseUrl);
        }

        return FallbackTreasuryAnalyzer.Analyze(context);
    }

    private Task<string?> InvokeConfiguredLlmAsync(
        string systemPrompt,
        string userPrompt,
        CancellationToken cancellationToken) =>
        string.Equals(_options.Provider, "OpenAiCompatible", StringComparison.OrdinalIgnoreCase)
            ? CallOpenAiCompatibleAsync(systemPrompt, userPrompt, cancellationToken)
            : CallOllamaAsync(systemPrompt, userPrompt, cancellationToken);

    private async Task<string?> CallOllamaAsync(string systemPrompt, string prompt, CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient(HttpClientName);
        client.BaseAddress = new Uri(_options.BaseUrl.TrimEnd('/') + "/");
        client.Timeout = TimeSpan.FromSeconds(Math.Clamp(_options.TimeoutSeconds, 2, 60));

        var payload = new
        {
            model = _options.Model,
            stream = false,
            format = "json",
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = prompt }
            }
        };

        using var response = await client.PostAsJsonAsync("api/chat", payload, cancellationToken);
        response.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
        if (doc.RootElement.TryGetProperty("message", out var msg) &&
            msg.TryGetProperty("content", out var content))
        {
            return content.GetString();
        }

        return null;
    }

    private async Task<string?> CallOpenAiCompatibleAsync(string systemPrompt, string prompt, CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient(HttpClientName);
        client.BaseAddress = new Uri(_options.BaseUrl.TrimEnd('/') + "/");
        client.Timeout = TimeSpan.FromSeconds(Math.Clamp(_options.TimeoutSeconds, 2, 60));

        if (!string.IsNullOrWhiteSpace(_options.ApiKey))
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);

        var payload = new
        {
            model = _options.Model,
            response_format = new { type = "json_object" },
            messages = new[]
            {
                new { role = "system", content = systemPrompt },
                new { role = "user", content = prompt }
            }
        };

        using var response = await client.PostAsJsonAsync("v1/chat/completions", payload, cancellationToken);
        if (response.StatusCode == HttpStatusCode.BadRequest)
        {
            // Some OpenAI-compatible / free models reject response_format; retry once without it.
            var plainPayload = new
            {
                model = _options.Model,
                messages = new[]
                {
                    new { role = "system", content = systemPrompt },
                    new { role = "user", content = prompt }
                }
            };

            using var retryResponse = await client.PostAsJsonAsync("v1/chat/completions", plainPayload, cancellationToken);
            retryResponse.EnsureSuccessStatusCode();
            return await ExtractOpenAiMessageContentAsync(retryResponse, cancellationToken);
        }

        response.EnsureSuccessStatusCode();
        return await ExtractOpenAiMessageContentAsync(response, cancellationToken);
    }

    private static async Task<string?> ExtractOpenAiMessageContentAsync(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        using var doc = await JsonDocument.ParseAsync(
            await response.Content.ReadAsStreamAsync(cancellationToken),
            cancellationToken: cancellationToken);

        var choices = doc.RootElement.GetProperty("choices");
        if (choices.GetArrayLength() > 0 &&
            choices[0].TryGetProperty("message", out var message) &&
            message.TryGetProperty("content", out var content))
        {
            return content.GetString();
        }

        return null;
    }

    private static string BuildReminderPrompt(ReminderGenerationContext ctx)
    {
        var tone = ctx.Level switch
        {
            ReminderLevel.Friendly => "courtois et bienveillant (premier rappel J+3)",
            ReminderLevel.Formal => "professionnel et ferme (relance officielle J+15)",
            ReminderLevel.FinalNotice => "très ferme, dernier avis avant recouvrement (J+30)",
            _ => "professionnel"
        };

        return $"""
            Rédige un e-mail de relance client en français au ton {tone}.
            Contexte :
            - Entreprise émettrice : {ctx.CompanyName}
            - Client : {ctx.ClientName}
            - Numéro de facture : {ctx.InvoiceNumber}
            - Montant total : {ctx.TotalAmount:F3} {ctx.Currency}
            - Montant restant dû : {ctx.RemainingAmount:F3} {ctx.Currency}
            - Date d'échéance : {ctx.DueDate:dd/MM/yyyy}
            - Jours de retard : {ctx.DaysOverdue}
            - Lien facture en ligne : {ctx.PublicInvoiceUrl ?? "non communiqué"}

            Retourne strictement un objet JSON :
            {"{"}"subject": "objet concis", "content": "corps de l'e-mail prêt à envoyer"{"}"}
            """;
    }

    private static string BuildTreasuryPrompt(TreasuryAnalysisContext ctx)
    {
        var urgentLines = ctx.UrgentOverdueInvoices.Count == 0
            ? "Aucune facture en retard."
            : string.Join("\n", ctx.UrgentOverdueInvoices.Select(i =>
                $"- {i.InvoiceNumber} ({i.ClientName}) : reste dû {i.RemainingAmount:F3} {ctx.Currency}, retard {i.DaysOverdue}j, route=\"/app/invoices/{i.InvoiceId}\""));

        var baselineScore = FallbackTreasuryAnalyzer.ComputeHealthScore(ctx);

        return $"""
            Analyse la santé de trésorerie de l'entreprise {ctx.CompanyName} en français et propose un plan d'action concis.
            Données financières ({ctx.Currency}) :
            - Total facturé : {ctx.TotalInvoiced:F3} {ctx.Currency}
            - Total encaissé : {ctx.TotalCollected:F3} {ctx.Currency}
            - Reste à encaisser : {ctx.TotalOutstanding:F3} {ctx.Currency}
            - Montant en retard : {ctx.TotalOverdueAmount:F3} {ctx.Currency} ({ctx.OverdueInvoicesCount} facture(s))
            - Brouillons de relance à valider : {ctx.PendingReminderDraftsCount}
            - Devis envoyés en attente : {ctx.SentQuotesCount} · Devis acceptés non convertis : {ctx.AcceptedQuotesCount}
            - Taux de conversion devis : {ctx.QuoteConversionRatePercent:0.#} %
            - Score de référence indicatif : {baselineScore}/100

            Factures urgentes en retard :
            {urgentLines}

            Routes autorisées pour "targetRoute" : "/app/reminders", "/app/invoices", "/app/quotes", "/app/accounting", ou une route exacte "/app/invoices/<id>" listée ci-dessus.
            Priorités autorisées pour "priority" : "High", "Medium", "Normal".
            Retourne strictement un objet JSON valide sans texte autour, au format exact :
            {"{"}"healthScore": 65, "healthLabel": "Saine", "summary": "...", "keyInsights": ["...", "...", "..."], "priorityActions": [{"{"}"title": "...", "description": "...", "priority": "High", "targetRoute": "/app/reminders"{"}"}]{"}"}
            """;
    }

    private static string NormalizePriority(string? priority) =>
        priority?.Trim().ToLowerInvariant() switch
        {
            "high" or "haute" or "critique" or "urgent" => "High",
            "medium" or "moyenne" => "Medium",
            _ => "Normal"
        };

    private static string SanitizeTargetRoute(string? route, HashSet<string> allowedInvoiceRoutes)
    {
        if (string.IsNullOrWhiteSpace(route))
            return "/app/invoices";

        var trimmed = route.Trim();
        if (trimmed is "/app/reminders" or "/app/invoices" or "/app/quotes" or "/app/accounting" or "/app/clients" or "/app/invoices/new" or "/app/quotes/new")
            return trimmed;

        if (allowedInvoiceRoutes.Contains(trimmed))
            return trimmed;

        return "/app/reminders";
    }

    private static T? TryParseJson<T>(string? raw) where T : class
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var cleaned = raw.Trim();

        // Remove reasoning blocks (<think>...</think>) if emitted by reasoning models
        var thinkEnd = cleaned.LastIndexOf("</think>", StringComparison.OrdinalIgnoreCase);
        if (thinkEnd >= 0)
        {
            cleaned = cleaned[(thinkEnd + "</think>".Length)..].Trim();
        }

        if (cleaned.StartsWith("```", StringComparison.Ordinal))
        {
            var firstNewLine = cleaned.IndexOf('\n');
            var lastFence = cleaned.LastIndexOf("```", StringComparison.Ordinal);
            if (firstNewLine >= 0 && lastFence > firstNewLine)
                cleaned = cleaned[(firstNewLine + 1)..lastFence].Trim();
        }

        if (TryDeserialize<T>(cleaned) is { } direct)
            return direct;

        // Extract the outermost JSON object if the LLM wrapped it in prose or markdown
        var firstBrace = cleaned.IndexOf('{');
        var lastBrace = cleaned.LastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace)
        {
            return TryDeserialize<T>(cleaned[firstBrace..(lastBrace + 1)]);
        }

        return null;
    }

    private static T? TryDeserialize<T>(string json) where T : class
    {
        try
        {
            return JsonSerializer.Deserialize<T>(json, JsonOptions);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private sealed record AiReminderJson(string? Subject, string? Content);

    private sealed record AiTreasuryActionJson(string? Title, string? Description, string? Priority, string? TargetRoute);

    private sealed record AiTreasuryJson(
        decimal? HealthScore,
        string? HealthLabel,
        string? Summary,
        List<string>? KeyInsights,
        List<AiTreasuryActionJson>? PriorityActions);
}
