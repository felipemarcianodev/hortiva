using Hortiva.Domain.Exceptions;

namespace Hortiva.Application.Common;

/// <summary>Executa um caso de uso e converte a exceção do domínio no erro do contrato da API.</summary>
internal static class CasoUso
{
    public static async Task<Resultado<T>> ExecutarAsync<T>(Func<Task<T>> acao)
    {
        try
        {
            return Resultado<T>.Ok(await acao());
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<T>(ex);
        }
        catch (Exception ex) when (ex is FalhaNoEnvioException or FalhaNoBackupException)
        {
            // O serviço de fora recusou. A mensagem foi escrita para o dono e não leva segredo.
            return Resultado<T>.Falha(CodigosDeErro.OperacaoRecusada, ex.Message);
        }
    }
}
