using Hortiva.API.Login;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

/// <summary>Configurações > Backup. A chave e a senha entram cifradas no banco e nunca voltam. Restaurar não é feito pela API.</summary>
[ApiController]
[Authorize(LoginDoKeycloak.Administrador)]
[Route("api/configuracoes/backup")]
public class BackupController(IBackupAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Obter(CancellationToken cancellationToken) => this.Responder(await appService.ObterAsync(cancellationToken));

    [HttpPut]
    [RequestSizeLimit(16 * 1024)]
    public async Task<IActionResult> Salvar([FromBody] SalvarBackupRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.SalvarAsync(requisicao, cancellationToken));

    [HttpPost("teste")]
    public async Task<IActionResult> Testar(CancellationToken cancellationToken) => this.Responder(await appService.TestarAsync(cancellationToken));

    [HttpPost("executar")]
    public async Task<IActionResult> Executar(CancellationToken cancellationToken) => this.Responder(await appService.PedirAsync(cancellationToken));
}
