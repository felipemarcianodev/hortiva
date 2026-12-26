using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

/// <summary>Preferências de quem entrou (Configurações > Aparência).</summary>
[ApiController]
[Route("api/preferencias")]
public class PreferenciasController(IPreferenciasAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Obter(CancellationToken cancellationToken) => this.Responder(await appService.ObterAsync(cancellationToken));

    [HttpPut]
    [RequestSizeLimit(1024)]
    public async Task<IActionResult> Salvar([FromBody] SalvarPreferenciasRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.SalvarAsync(requisicao, cancellationToken));
}
