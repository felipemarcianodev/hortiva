using Hortiva.API.Dtos;
using Hortiva.Application.Common;
using Microsoft.AspNetCore.Mvc;

namespace Hortiva.API.Controllers;

/// <summary>Converte o <see cref="Resultado{T}"/> da Application em resposta HTTP no formato de erro do contrato.</summary>
public static class RespostaExtensions
{
    public static IActionResult Responder<T>(this ControllerBase controller, Resultado<T> resultado) =>
        resultado.Sucesso ? controller.Ok(resultado.Valor) : controller.ResponderErro(resultado.Erro!);

    public static ObjectResult ResponderErro(this ControllerBase controller, ErroDeAplicacao erro)
    {
        var status = erro.Codigo switch
        {
            CodigosDeErro.NaoEncontrado => StatusCodes.Status404NotFound,
            CodigosDeErro.ConflitoDeVersao or CodigosDeErro.OperacaoRecusada => StatusCodes.Status409Conflict,
            CodigosDeErro.ContratoInvalido => StatusCodes.Status422UnprocessableEntity,
            _ => StatusCodes.Status400BadRequest,
        };
        return new ObjectResult(new ErroDto(erro.Codigo, erro.Mensagem, erro.VersaoAtual)) { StatusCode = status };
    }
}
