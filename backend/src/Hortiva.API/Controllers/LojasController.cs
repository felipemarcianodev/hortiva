using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

[ApiController]
[Route("api/lojas")]
public class LojasController(ICatalogoAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarLojasAsync(cancellationToken));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Renomear(Guid id, [FromBody] RenomearLojaRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.RenomearLojaAsync(id, requisicao, cancellationToken));
}
