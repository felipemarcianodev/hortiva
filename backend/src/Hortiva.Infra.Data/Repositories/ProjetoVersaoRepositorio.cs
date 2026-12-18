using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class ProjetoVersaoRepositorio(HortivaDbContext contexto) : IProjetoVersaoRepositorio
{
    public async Task<IReadOnlyList<ProjetoVersao>> ListarPorProjetoAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        await contexto.ProjetoVersoes.AsNoTracking()
            .Where(v => v.ProjetoId == projetoId)
            .OrderByDescending(v => v.Versao)
            .ToListAsync(cancellationToken);

    public Task<ProjetoVersao?> ObterAsync(Guid projetoId, Guid versaoId, CancellationToken cancellationToken = default) =>
        contexto.ProjetoVersoes.AsNoTracking()
            .FirstOrDefaultAsync(v => v.ProjetoId == projetoId && v.Id == versaoId, cancellationToken);

    public void Adicionar(ProjetoVersao versao) => contexto.ProjetoVersoes.Add(versao);
}
