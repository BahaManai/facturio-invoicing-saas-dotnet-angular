using System.Net;
using System.Text;
using System.Text.Json;
using Facturio.Application.Common.Interfaces;
using Facturio.Application.Common.Models;
using Facturio.Application.Features.Auth.Commands.RegisterTenant;
using Facturio.Application.Features.Clients.Commands.CreateClient;
using Facturio.Application.Features.Dashboard.Commands.AnalyzeDashboardTreasury;
using Facturio.Application.Features.Invoices.Commands.CreateInvoice;
using Facturio.Application.Features.Payments.Commands.RecordPayment;
using Facturio.Application.Tests.TestHarness;
using Facturio.Domain.Enums;
using Facturio.Infrastructure.Services.Ai;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Facturio.Application.Tests.PortalAndDashboard;

public sealed class DashboardTreasuryAiTests
{
    [Fact]
    public async Task AnalyzeDashboardTreasury_ShouldScoreHealthyVsOverdue_AndRecordAuditLog()
    {
        using var fixture = new FacturioTestFixture();

        var reg = await new RegisterTenantCommandHandler(
                fixture.DbContext, fixture.PasswordHasher, fixture.JwtTokenGenerator, fixture.Clock)
            .Handle(
                new RegisterTenantCommand("Atlas IA SARL", "admin@atlasia.tn", "Password123", "Youssef", "M", "TND", 19m, "123/A"),
                CancellationToken.None);

        fixture.CurrentUser.SetContext(reg.Tenant.Id, reg.User.Id);

        var client = await new CreateClientCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.AuditService)
            .Handle(new CreateClientCommand("Client Trésorerie SA", "cfo@client.tn", "Sami"), CancellationToken.None);

        // 1) Healthy fully paid invoice
        var paidInvoice = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(client.Id, new DateOnly(2026, 11, 10), new DateOnly(2026, 12, 10), null, 1.000m, null, true,
                    [new DocumentLineInput(null, "Consulting", 1m, 2000m, 19m)]),
                CancellationToken.None);

        await new RecordPaymentCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser, fixture.Clock, fixture.AuditService)
            .Handle(
                new RecordPaymentCommand(paidInvoice.Id, paidInvoice.TotalAmount, new DateOnly(2026, 11, 15), PaymentMethod.BankTransfer, "VIR-1", null),
                CancellationToken.None);

        var handler = new AnalyzeDashboardTreasuryCommandHandler(
            fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
            fixture.AiService, fixture.Clock, fixture.AuditService);

        var healthyAnalysis = await handler.Handle(new AnalyzeDashboardTreasuryCommand(), CancellationToken.None);

        Assert.InRange(healthyAnalysis.HealthScore, 80, 100);
        Assert.Equal("Excellente", healthyAnalysis.HealthLabel);
        Assert.NotEmpty(healthyAnalysis.KeyInsights);
        Assert.NotEmpty(healthyAnalysis.PriorityActions);
        Assert.False(healthyAnalysis.IsAiGenerated);

        // 2) Add a large overdue invoice (due 25 days ago)
        var overdueInvoice = await new CreateInvoiceCommandHandler(
                fixture.DbContext, fixture.CurrentUser, fixture.CurrentUser,
                fixture.DocumentNumberGenerator, fixture.PublicTokenGenerator, fixture.Clock, fixture.AuditService)
            .Handle(
                new CreateInvoiceCommand(client.Id, new DateOnly(2026, 10, 10), new DateOnly(2026, 11, 9), null, 1.000m, null, true,
                    [new DocumentLineInput(null, "Projet ERP", 1m, 10000m, 19m)]),
                CancellationToken.None);

        var stressedAnalysis = await handler.Handle(new AnalyzeDashboardTreasuryCommand(), CancellationToken.None);

        Assert.True(stressedAnalysis.HealthScore < healthyAnalysis.HealthScore);
        Assert.Contains(stressedAnalysis.PriorityActions, a => a.TargetRoute == $"/app/invoices/{overdueInvoice.Id}");

        var auditEntries = await fixture.DbContext.AuditLogs
            .AsNoTracking()
            .Where(a => a.Action == "TreasuryAiAnalyzed")
            .ToListAsync();
        Assert.Equal(2, auditEntries.Count);
    }

    [Fact]
    public async Task HybridAiService_ShouldParseOpenAiTreasuryJson_AndSanitizeUnsafeRoutes()
    {
        var invoiceId = Guid.NewGuid();
        var llmContent = JsonSerializer.Serialize(new
        {
            healthScore = 72,
            healthLabel = "Saine",
            summary = "La trésorerie est globalement maîtrisée malgré une facture échue.",
            keyInsights = new[]
            {
                "Encaissement à 70 % du CA facturé.",
                "Une facture majeure reste à recouvrer."
            },
            priorityActions = new[]
            {
                new
                {
                    title = "Relancer la facture urgente",
                    description = "Contacter le client dès aujourd'hui.",
                    priority = "High",
                    targetRoute = $"/app/invoices/{invoiceId}"
                },
                new
                {
                    title = "Action avec URL externe hallucinée",
                    description = "Doit être assainie vers une route interne.",
                    priority = "Medium",
                    targetRoute = "https://evil.example.com/phish"
                }
            }
        });

        var openAiResponse = JsonSerializer.Serialize(new
        {
            choices = new[]
            {
                new { message = new { content = llmContent } }
            }
        });

        var factory = new StubHttpClientFactory(openAiResponse);
        var aiService = new HybridAiService(
            factory,
            Options.Create(new AiOptions
            {
                Provider = "OpenAiCompatible",
                BaseUrl = "https://openrouter.ai/api",
                Model = "openrouter/free",
                ApiKey = "sk-test",
                TimeoutSeconds = 10
            }),
            NullLogger<HybridAiService>.Instance);

        var ctx = new TreasuryAnalysisContext(
            CompanyName: "Atlas Digital SARL",
            Currency: "TND",
            TotalInvoiced: 10000m,
            TotalCollected: 7000m,
            TotalOutstanding: 3000m,
            TotalOverdueAmount: 3000m,
            OverdueInvoicesCount: 1,
            PendingReminderDraftsCount: 1,
            SentQuotesCount: 2,
            AcceptedQuotesCount: 0,
            QuoteConversionRatePercent: 50m,
            UrgentOverdueInvoices: [new TreasuryUrgentInvoiceItem(invoiceId, "FAC-2026-0001", "Client X", 3000m, 12)]);

        var result = await aiService.GenerateTreasuryAnalysisAsync(ctx);

        Assert.True(result.IsAiGenerated);
        Assert.Equal("OpenAiCompatible:openrouter/free", result.ProviderUsed);
        Assert.Equal(72, result.HealthScore);
        Assert.Equal("Saine", result.HealthLabel);
        Assert.Equal(2, result.PriorityActions.Count);
        Assert.Equal($"/app/invoices/{invoiceId}", result.PriorityActions[0].TargetRoute);
        Assert.Equal("/app/reminders", result.PriorityActions[1].TargetRoute); // Sanitized!
    }

    [Fact]
    public async Task HybridAiService_ShouldRetryWithoutResponseFormat_AndExtractJsonFromReasoningProse()
    {
        var wrappedContent = """
            <think>Analyse rapide du cash-flow...</think>
            Voici votre diagnostic JSON :
            ```json
            {"healthScore": "68.4", "healthLabel": "Saine", "summary": "Bon encaissement global.", "keyInsights": ["Encaissement solide."], "priorityActions": [{"title": "Voir factures", "description": "Suivre les échéances.", "priority": "Medium", "targetRoute": "/app/invoices"}]}
            ```
            """;

        var openAiResponse = JsonSerializer.Serialize(new
        {
            choices = new[] { new { message = new { content = wrappedContent } } }
        });

        var handler = new RetryAfterBadRequestHandler(openAiResponse);
        var aiService = new HybridAiService(
            new DelegateHttpClientFactory(handler),
            Options.Create(new AiOptions
            {
                Provider = "OpenAiCompatible",
                BaseUrl = "https://openrouter.ai/api",
                Model = "openrouter/free",
                ApiKey = "sk-test",
                TimeoutSeconds = 10
            }),
            NullLogger<HybridAiService>.Instance);

        var ctx = new TreasuryAnalysisContext(
            "Atlas", "TND", 5000m, 3500m, 1500m, 500m, 1, 0, 1, 0, 50m, []);

        var result = await aiService.GenerateTreasuryAnalysisAsync(ctx);

        Assert.Equal(2, handler.Calls);
        Assert.True(result.IsAiGenerated);
        Assert.Equal(68, result.HealthScore);
        Assert.Equal("Saine", result.HealthLabel);
        Assert.Equal("/app/invoices", result.PriorityActions[0].TargetRoute);
    }

    private sealed class StubHttpClientFactory(string jsonBody) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) =>
            new(new StubHandler(jsonBody));
    }

    private sealed class StubHandler(string jsonBody) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(jsonBody, Encoding.UTF8, "application/json")
            });
    }

    private sealed class DelegateHttpClientFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class RetryAfterBadRequestHandler(string jsonBody) : HttpMessageHandler
    {
        public int Calls { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Calls++;
            if (Calls == 1)
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.BadRequest));

            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(jsonBody, Encoding.UTF8, "application/json")
            });
        }
    }
}
