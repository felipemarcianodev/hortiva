namespace Hortiva.Domain.Interfaces;

public interface IUnidadeDeTrabalho
{
    /// <summary>Grava tudo numa transação. Lança <see cref="Exceptions.ConflitoDeVersaoException"/> se o projeto mudou no meio do caminho.</summary>
    Task SalvarAsync(CancellationToken cancellationToken = default);
}
