using Hortiva.Domain.Exceptions;

namespace Hortiva.Application.Common;

/// <summary>Converte a exceção do domínio no código de erro do contrato da API.</summary>
internal static class TradutorDeErros
{
    public static Resultado<T> Traduzir<T>(DominioException ex) => ex switch
    {
        ConflitoDeVersaoException c => Resultado<T>.Falha(CodigosDeErro.ConflitoDeVersao, c.Message, c.VersaoAtual),
        ConflitoDoCadernoException => Resultado<T>.Falha(CodigosDeErro.ConflitoDeVersao, ex.Message),
        OperacaoRecusadaException => Resultado<T>.Falha(CodigosDeErro.OperacaoRecusada, ex.Message),
        RecursoNaoEncontradoException => Resultado<T>.Falha(CodigosDeErro.NaoEncontrado, ex.Message),
        ContratoInvalidoException => Resultado<T>.Falha(CodigosDeErro.ContratoInvalido, ex.Message),
        _ => Resultado<T>.Falha(CodigosDeErro.Validacao, ex.Message),
    };
}
