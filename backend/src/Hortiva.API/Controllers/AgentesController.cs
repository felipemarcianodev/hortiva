using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

/// <summary>Configurações > Acesso de agentes: tokens do servidor MCP e auditoria das chamadas.</summary>
[ApiController]
[Route("api/agentes")]
public class AgentesController(IAgenteAppService appService, IConfiguration configuracao) : ControllerBase
{
    /// <summary>Endereço que o agente usa, para a tela montar o comando de instalação.</summary>
    [HttpGet("endereco")]
    public IActionResult ObterEndereco() => Ok(new { endereco = configuracao["Mcp:Endereco"] });

    [HttpGet("tokens")]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarTokensAsync(cancellationToken));

    [HttpPost("tokens")]
    [RequestSizeLimit(4 * 1024)]
    public async Task<IActionResult> Criar([FromBody] CriarTokenRequest? requisicao, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";
        return this.Responder(await appService.CriarTokenAsync(requisicao, cancellationToken));
    }

    [HttpPost("tokens/{id:guid}/revogar")]
    public async Task<IActionResult> Revogar(Guid id, CancellationToken cancellationToken) =>
        this.Responder(await appService.RevogarTokenAsync(id, cancellationToken));

    [HttpGet("chamadas")]
    public async Task<IActionResult> ListarChamadas(CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarChamadasAsync(cancellationToken));
}
