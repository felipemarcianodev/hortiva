using Hortiva.API.Login;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

/// <summary>Configurações > E-mail. A senha entra cifrada no banco e nunca volta.</summary>
[ApiController]
[Authorize(LoginDoKeycloak.Administrador)]
[Route("api/configuracoes/email")]
public class ConfiguracaoDeEmailController(IEmailAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Obter(CancellationToken cancellationToken) => this.Responder(await appService.ObterAsync(cancellationToken));

    [HttpPut]
    [RequestSizeLimit(16 * 1024)]
    public async Task<IActionResult> Salvar([FromBody] SalvarEmailRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.SalvarAsync(requisicao, cancellationToken));

    [HttpDelete]
    public async Task<IActionResult> Apagar(CancellationToken cancellationToken) => this.Responder(await appService.ApagarAsync(cancellationToken));

    [HttpPost("teste")]
    public async Task<IActionResult> Testar(CancellationToken cancellationToken) => this.Responder(await appService.TestarAsync(cancellationToken));
}
