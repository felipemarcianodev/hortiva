using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class ProjetoRepositorio(HortivaDbContext contexto) : IProjetoRepositorio
{
    public async Task<IReadOnlyList<Projeto>> ListarAsync(CancellationToken cancellationToken = default) =>
        await contexto.Projetos.AsNoTracking().OrderByDescending(p => p.AtualizadoEm).ToListAsync(cancellationToken);

    public Task<Projeto?> ObterAsync(Guid id, CancellationToken cancellationToken = default) =>
        contexto.Projetos.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

    public void Adicionar(Projeto projeto) => contexto.Projetos.Add(projeto);

    public void Remover(Projeto projeto) => contexto.Projetos.Remove(projeto);
}
