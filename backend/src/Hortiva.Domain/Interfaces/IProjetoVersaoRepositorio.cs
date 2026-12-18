using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface IProjetoVersaoRepositorio
{
    /// <summary>Instantâneos do projeto, da versão mais nova para a mais antiga.</summary>
    Task<IReadOnlyList<ProjetoVersao>> ListarPorProjetoAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<ProjetoVersao?> ObterAsync(Guid projetoId, Guid versaoId, CancellationToken cancellationToken = default);

    void Adicionar(ProjetoVersao versao);
}
