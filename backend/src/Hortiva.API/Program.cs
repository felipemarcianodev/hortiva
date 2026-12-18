using System.Text.Json;
using Hortiva.Infra.Ioc;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHortiva(builder.Configuration);

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

if (app.Configuration.GetValue<bool>("Banco:AplicarMigracoesAoIniciar"))
{
    await app.Services.AplicarMigracoesAsync();
}

app.MapHealthChecks("/api/health", new HealthCheckOptions
{
    ResponseWriter = async (context, relatorio) =>
    {
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsync(JsonSerializer.Serialize(new
        {
            status = relatorio.Status.ToString(),
            verificacoes = relatorio.Entries.ToDictionary(e => e.Key, e => e.Value.Status.ToString()),
        }));
    },
});

app.MapControllers();

app.Run();

public partial class Program;
