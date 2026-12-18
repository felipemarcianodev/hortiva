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
        Responder(await appService.ListarAsync(cancellationToken));

    [HttpPost]
    public async Task<IActionResult> Criar([FromBody] CriarProjetoRequest? requisicao, CancellationToken cancellationToken)
    {
        var resultado = await appService.CriarAsync(requisicao, cancellationToken);
        return resultado.Sucesso
            ? CreatedAtAction(nameof(Abrir), new { id = resultado.Valor!.Id }, resultado.Valor)
            : Erro(resultado.Erro!);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Abrir(Guid id, CancellationToken cancellationToken) =>
        Responder(await appService.AbrirAsync(id, cancellationToken));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Salvar(Guid id, [FromBody] SalvarProjetoRequest? requisicao, CancellationToken cancellationToken) =>
        Responder(await appService.SalvarAsync(id, requisicao, cancellationToken));

    [HttpPost("importar")]
    public async Task<IActionResult> Importar([FromBody] ImportarProjetoRequest? requisicao, CancellationToken cancellationToken)
    {
        var resultado = await appService.ImportarAsync(requisicao, cancellationToken);
        return resultado.Sucesso
            ? CreatedAtAction(nameof(Abrir), new { id = resultado.Valor!.Id }, resultado.Valor)
            : Erro(resultado.Erro!);
    }

    [HttpGet("{id:guid}/versoes")]
    public async Task<IActionResult> ListarVersoes(Guid id, CancellationToken cancellationToken) =>
        Responder(await appService.ListarVersoesAsync(id, cancellationToken));

    [HttpPost("{id:guid}/versoes/{versaoId:guid}/restaurar")]
    public async Task<IActionResult> Restaurar(Guid id, Guid versaoId, [FromBody] RestaurarVersaoRequest? requisicao, CancellationToken cancellationToken) =>
        Responder(await appService.RestaurarAsync(id, versaoId, requisicao, cancellationToken));

    private IActionResult Responder<T>(Resultado<T> resultado) =>
        resultado.Sucesso ? Ok(resultado.Valor) : Erro(resultado.Erro!);

    private ObjectResult Erro(ErroDeAplicacao erro)
    {
        var status = erro.Codigo switch
        {
            CodigosDeErro.NaoEncontrado => StatusCodes.Status404NotFound,
            CodigosDeErro.ConflitoDeVersao => StatusCodes.Status409Conflict,
            CodigosDeErro.ContratoInvalido => StatusCodes.Status422UnprocessableEntity,
            _ => StatusCodes.Status400BadRequest,
        };
        return new ObjectResult(new ErroDto(erro.Codigo, erro.Mensagem, erro.VersaoAtual)) { StatusCode = status };
    }
}
