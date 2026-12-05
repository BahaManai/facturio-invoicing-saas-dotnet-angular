using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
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
        PropertyNameCaseInsensitive = true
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
            var prompt = BuildPrompt(context);
            var rawJson = string.Equals(_options.Provider, "OpenAiCompatible", StringComparison.OrdinalIgnoreCase)
                ? await CallOpenAiCompatibleAsync(prompt, cancellationToken)
                : await CallOllamaAsync(prompt, cancellationToken);

            var parsed = TryParseReminderJson(rawJson);
            if (parsed is not null)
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

    private async Task<string?> CallOllamaAsync(string prompt, CancellationToken cancellationToken)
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
                new { role = "system", content = "Tu es un assistant comptable B2B professionnel francophone. Réponds uniquement en JSON valide avec les clés \"subject\" et \"content\"." },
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

    private async Task<string?> CallOpenAiCompatibleAsync(string prompt, CancellationToken cancellationToken)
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
                new { role = "system", content = "Tu es un assistant comptable B2B professionnel francophone. Réponds uniquement en JSON valide avec les clés \"subject\" et \"content\"." },
                new { role = "user", content = prompt }
            }
        };

        using var response = await client.PostAsJsonAsync("v1/chat/completions", payload, cancellationToken);
        response.EnsureSuccessStatusCode();

        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
        var choices = doc.RootElement.GetProperty("choices");
        if (choices.GetArrayLength() > 0)
        {
            return choices[0].GetProperty("message").GetProperty("content").GetString();
        }

        return null;
    }

    private static string BuildPrompt(ReminderGenerationContext ctx)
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

    private static AiReminderJson? TryParseReminderJson(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var cleaned = raw.Trim();
        if (cleaned.StartsWith("```", StringComparison.Ordinal))
        {
            var firstNewLine = cleaned.IndexOf('\n');
            var lastFence = cleaned.LastIndexOf("```", StringComparison.Ordinal);
            if (firstNewLine >= 0 && lastFence > firstNewLine)
                cleaned = cleaned[(firstNewLine + 1)..lastFence].Trim();
        }

        try
        {
            var parsed = JsonSerializer.Deserialize<AiReminderJson>(cleaned, JsonOptions);
            if (parsed is not null &&
                !string.IsNullOrWhiteSpace(parsed.Subject) &&
                !string.IsNullOrWhiteSpace(parsed.Content))
            {
                return parsed;
            }
        }
        catch (JsonException)
        {
            return null;
        }

        return null;
    }

    private sealed record AiReminderJson(string Subject, string Content);
}
