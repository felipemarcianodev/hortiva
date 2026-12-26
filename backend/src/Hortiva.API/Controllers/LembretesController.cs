using Hortiva.API.Filters;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

[ApiController]
[Route("api/projetos/{projetoId:guid}/lembretes")]
[LimiteDeCorpo]
public class LembretesController(ILembreteAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(Guid projetoId, CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarAsync(projetoId, cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Criar(Guid projetoId, [FromBody] CriarLembreteRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.CriarAsync(projetoId, requisicao, cancellationToken));

    [HttpPost("{id:guid}/cancelar")]
    public async Task<IActionResult> Cancelar(Guid projetoId, Guid id, CancellationToken cancellationToken) =>
        this.Responder(await appService.CancelarAsync(projetoId, id, cancellationToken));

    [HttpPost("{id:guid}/tentar-de-novo")]
    public async Task<IActionResult> TentarDeNovo(Guid projetoId, Guid id, CancellationToken cancellationToken) =>
        this.Responder(await appService.TentarDeNovoAsync(projetoId, id, cancellationToken));
}
