using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hortiva.API.Dtos;
using Hortiva.API.Filters;
using Hortiva.API.Login;
using Hortiva.API.Mcp;
using Hortiva.API.Workers;
using Hortiva.Infra.Ioc;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(opcoes => opcoes.Limits.MaxRequestBodySize = LimiteDeCorpoAttribute.TamanhoMaximoEmBytes);

builder.Services.AddControllers()
    .AddJsonOptions(opcoes =>
    {
        opcoes.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        opcoes.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    })
    .ConfigureApiBehaviorOptions(opcoes =>
    {
        // Corpo malformado ou de tipo errado também responde no formato de erro do contrato.
        opcoes.InvalidModelStateResponseFactory = _ => new BadRequestObjectResult(
            new ErroDto("validacao", "A requisição é inválida: confira o formato do JSON enviado."));
    });
builder.Services.AddOpenApi();
builder.Services.AddLimiteDoMcp();
builder.Services.AddLoginDoKeycloak(builder.Configuration);
if (builder.Configuration.GetValue("Lembretes:Ligados", true)) builder.Services.AddHostedService<LembretesWorker>();
if (builder.Configuration.GetValue("Backup:Ligado", true)) builder.Services.AddHostedService<BackupWorker>();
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

// Vale também em desenvolvimento, que é como o compose sobe a API: o detalhe do erro fica no log, nunca na resposta.
app.UseExceptionHandler(erro => erro.Run(contexto =>
    contexto.Response.WriteAsJsonAsync(new ErroDto("erro-do-servidor", "O servidor não conseguiu responder agora."))));

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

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
}).AllowAnonymous();

app.MapControllers();

app.Run();

public partial class Program;
