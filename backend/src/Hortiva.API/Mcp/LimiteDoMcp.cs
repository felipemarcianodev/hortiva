using System.Threading.RateLimiting;
using Hortiva.API.Dtos;
using Microsoft.AspNetCore.RateLimiting;

namespace Hortiva.API.Mcp;

/// <summary>
/// Limite de rajada do MCP, por IP: particionar pelo token deixaria cada token inventado abrir uma partição nova. O gasto por
/// token é contido pelo teto diário, conferido no próprio servidor MCP.
/// </summary>
public static class LimiteDoMcp
{
    public const string Politica = "mcp";
    private const int PadraoPorMinuto = 30;

    public static IServiceCollection AddLimiteDoMcp(this IServiceCollection services) => services.AddRateLimiter(opcoes =>
    {
        opcoes.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        opcoes.OnRejected = async (contexto, cancellationToken) =>
            await contexto.HttpContext.Response.WriteAsJsonAsync(new ErroDto("limite-de-requisicoes", "Muitas chamadas seguidas. Espere um minuto e tente de novo."), cancellationToken);
        opcoes.AddPolicy(Politica, contexto => RateLimitPartition.GetFixedWindowLimiter(
            contexto.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = contexto.RequestServices.GetRequiredService<IConfiguration>().GetValue("Mcp:RequisicoesPorMinuto", PadraoPorMinuto),
                Window = TimeSpan.FromMinutes(1),
            }));
    });
}
