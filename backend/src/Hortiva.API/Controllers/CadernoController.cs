using Hortiva.API.Filters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

[ApiController]
[Route("api/projetos/{projetoId:guid}/caderno")]
[LimiteDeCorpo]
public class CadernoController(ICadernoAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Abrir(Guid projetoId, CancellationToken cancellationToken) =>
        this.Responder(await appService.AbrirAsync(projetoId, cancellationToken));

    [HttpPut("situacao")]
    public async Task<IActionResult> MudarSituacao(Guid projetoId, [FromBody] MudarSituacaoRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.MudarSituacaoAsync(projetoId, requisicao, AutorDaGravacao.Tela, cancellationToken));

    [HttpPut("proximo-passo")]
    public async Task<IActionResult> DefinirProximoPasso(Guid projetoId, [FromBody] DefinirProximoPassoRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.DefinirProximoPassoAsync(projetoId, requisicao, AutorDaGravacao.Tela, cancellationToken));

    [HttpPost("registros")]
    public async Task<IActionResult> Acrescentar(Guid projetoId, [FromBody] AcrescentarRegistroRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.AcrescentarAsync(projetoId, requisicao, AutorDaGravacao.Tela, cancellationToken));

    [HttpPost("registros/{registroId:guid}/desfazer")]
    public async Task<IActionResult> Desfazer(Guid projetoId, Guid registroId, CancellationToken cancellationToken) =>
        this.Responder(await appService.DesfazerAsync(projetoId, registroId, cancellationToken));
}
