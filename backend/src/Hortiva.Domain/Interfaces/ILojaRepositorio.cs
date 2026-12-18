using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface ILojaRepositorio
{
    /// <summary>As lojas, na ordem das colunas da cotação.</summary>
    Task<IReadOnlyList<Loja>> ListarAsync(CancellationToken cancellationToken = default);

    Task<Loja?> ObterAsync(Guid id, CancellationToken cancellationToken = default);
}
