var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHealthChecks();
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler();

app.MapHealthChecks("/health");

app.MapGet("/api/ping", () => Results.Ok(new
{
    service = "Facturio.Api",
    status = "ok",
    environment = app.Environment.EnvironmentName,
    utcNow = DateTime.UtcNow
}));

app.Run();
