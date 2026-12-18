namespace Hortiva.Domain.Exceptions;

/// <summary>A versão que o cliente tem difere da versão atual do projeto (concorrência otimista).</summary>
public class ConflitoDeVersaoException(int versaoAtual)
    : DominioException($"O projeto foi alterado por outra sessão. A versão atual é a {versaoAtual}.")
{
    public int VersaoAtual { get; } = versaoAtual;
}
