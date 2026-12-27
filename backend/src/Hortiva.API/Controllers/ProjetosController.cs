using Hortiva.API.Dtos;
using Hortiva.API.Filters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Services;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

[ApiController]
[Route("api/projetos")]
[LimiteDeCorpo]
public class ProjetosController(IProjetoAppService appService) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarAsync(cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Criar([FromBody] CriarProjetoRequest? requisicao, CancellationToken cancellationToken)
    {
        var resultado = await appService.CriarAsync(requisicao, cancellationToken);
        return resultado.Sucesso
            ? CreatedAtAction(nameof(Abrir), new { id = resultado.Valor!.Id }, resultado.Valor)
            : this.ResponderErro(resultado.Erro!);
    }

    [HttpPost("ideias")]
    public async Task<IActionResult> CriarIdeia([FromBody] CriarIdeiaRequest? requisicao, CancellationToken cancellationToken)
    {
        var resultado = await appService.CriarIdeiaAsync(requisicao, AutorDaGravacao.Tela, cancellationToken);
        return resultado.Sucesso
            ? CreatedAtAction(nameof(Abrir), new { id = resultado.Valor!.Id }, resultado.Valor)
            : this.ResponderErro(resultado.Erro!);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Abrir(Guid id, CancellationToken cancellationToken) =>
        this.Responder(await appService.AbrirAsync(id, cancellationToken));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Excluir(Guid id, CancellationToken cancellationToken)
    {
        var resultado = await appService.ExcluirAsync(id, cancellationToken);
        return resultado.Sucesso ? NoContent() : this.ResponderErro(resultado.Erro!);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Salvar(Guid id, [FromBody] SalvarProjetoRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.SalvarAsync(id, requisicao, cancellationToken));

    [HttpPost("importar")]
    public async Task<IActionResult> Importar([FromBody] ImportarProjetoRequest? requisicao, CancellationToken cancellationToken)
    {
        var resultado = await appService.ImportarAsync(requisicao, cancellationToken);
        return resultado.Sucesso
            ? CreatedAtAction(nameof(Abrir), new { id = resultado.Valor!.Id }, resultado.Valor)
            : this.ResponderErro(resultado.Erro!);
    }

    [HttpGet("{id:guid}/versoes")]
    public async Task<IActionResult> ListarVersoes(Guid id, CancellationToken cancellationToken) =>
        this.Responder(await appService.ListarVersoesAsync(id, cancellationToken));

    [HttpPost("{id:guid}/versoes/{versaoId:guid}/restaurar")]
    public async Task<IActionResult> Restaurar(Guid id, Guid versaoId, [FromBody] RestaurarVersaoRequest? requisicao, CancellationToken cancellationToken) =>
        this.Responder(await appService.RestaurarAsync(id, versaoId, requisicao, cancellationToken));
}
