using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface IProjetoRepositorio
{
    /// <summary>Todos os projetos, do alterado mais recentemente para o mais antigo.</summary>
    Task<IReadOnlyList<Projeto>> ListarAsync(CancellationToken cancellationToken = default);

    Task<Projeto?> ObterAsync(Guid id, CancellationToken cancellationToken = default);

    void Adicionar(Projeto projeto);

    /// <summary>Marca o projeto para exclusão; as versões saem junto (cascata no banco).</summary>
    void Remover(Projeto projeto);
}
