using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class LojaRepositorio(HortivaDbContext contexto) : ILojaRepositorio
{
    public async Task<IReadOnlyList<Loja>> ListarAsync(CancellationToken cancellationToken = default) =>
        await contexto.Lojas.OrderBy(l => l.Ordem).ToListAsync(cancellationToken);

    public Task<Loja?> ObterAsync(Guid id, CancellationToken cancellationToken = default) =>
        contexto.Lojas.FirstOrDefaultAsync(l => l.Id == id, cancellationToken);
}
