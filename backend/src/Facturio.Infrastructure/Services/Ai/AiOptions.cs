namespace Facturio.Infrastructure.Services.Ai;

public sealed class AiOptions
{
    public const string SectionName = "Ai";

    /// <summary>
    /// "Ollama", "OpenAiCompatible" ou "Fallback".
    /// </summary>
    public string Provider { get; init; } = "Ollama";
    public string BaseUrl { get; init; } = "http://localhost:11434";
    public string Model { get; init; } = "llama3.2:3b";
    public string? ApiKey { get; init; }
    public int TimeoutSeconds { get; init; } = 8;
}
