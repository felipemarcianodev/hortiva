using Hortiva.API.Filters;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

[ApiController]
[Route("api/precos")]
[LimiteDeCorpo]
public class PrecosController(ICatalogoAppService appService) : ControllerBase
{
    [HttpPost("consulta")]
    public async Task<IActionResult> Consultar([FromBody] ConsultarPrecosRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.ConsultarPrecosAsync(requisicao, cancellationToken));

    [HttpPut]
    public async Task<IActionResult> Definir([FromBody] DefinirPrecoRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.DefinirPrecoAsync(requisicao, cancellationToken));

    [HttpPost("importar")]
    public async Task<IActionResult> Importar([FromBody] ImportarPrecosRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.ImportarPrecosAsync(requisicao, cancellationToken));
}
