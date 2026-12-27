using System.Text.Json;
using System.Text.Json.Nodes;
using Hortiva.API.Dtos;
using Hortiva.API.Mcp;
using Hortiva.Application.Mcp;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Hortiva.API.Controllers;

/// <summary>
/// Servidor MCP pelo transporte Streamable HTTP: uma mensagem JSON-RPC por POST, com a resposta em application/json. Não há
/// fluxo de eventos, então o GET responde 405. A autenticação é o token de agente, no cabeçalho Authorization.
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("api/mcp")]
public class McpController(IAgenteAppService agentes, IServidorMcp servidor, IConfiguration configuracao) : ControllerBase
{
    [HttpPost]
    [EnableRateLimiting(LimiteDoMcp.Politica)]
    [RequestSizeLimit(64 * 1024)]
    public async Task<IActionResult> Receber(CancellationToken cancellationToken)
    {
        if (!VerificarOrigem(Request.Headers.Origin.ToString()))
            return StatusCode(StatusCodes.Status403Forbidden, new ErroDto("origem-recusada", "Esta origem não pode usar o servidor MCP."));

        if (await agentes.AutenticarAsync(Request.Headers.Authorization.ToString(), cancellationToken) is not { } agente)
        {
            Response.Headers.WWWAuthenticate = "Bearer realm=\"hortiva-mcp\"";
            return Unauthorized(new ErroDto("nao-autorizado", "Token ausente, inválido, vencido ou revogado."));
        }

        JsonNode? mensagem;
        try
        {
            mensagem = await JsonNode.ParseAsync(Request.Body, cancellationToken: cancellationToken);
        }
        catch (JsonException)
        {
            return ResponderJson(JsonRpc.MontarErro(null, JsonRpc.ErroDeLeitura, "O corpo não é um JSON válido."));
        }

        var resposta = await servidor.ProcessarAsync(mensagem, agente, cancellationToken);
        return resposta is null ? Accepted() : ResponderJson(resposta);
    }

    [HttpGet]
    public IActionResult RecusarFluxo() => StatusCode(StatusCodes.Status405MethodNotAllowed);

    // Programas como o Claude Code não mandam Origin; navegador manda. Só a origem configurada passa.
    private bool VerificarOrigem(string origem) =>
        origem.Length == 0 || (configuracao.GetSection("Mcp:OrigensPermitidas").Get<string[]>() ?? []).Contains(origem, StringComparer.OrdinalIgnoreCase);

    private ContentResult ResponderJson(JsonObject corpo) => Content(corpo.ToJsonString(), "application/json");
}
