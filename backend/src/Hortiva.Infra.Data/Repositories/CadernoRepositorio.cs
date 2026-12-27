using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class CadernoRepositorio(HortivaDbContext contexto) : ICadernoRepositorio
{
    public Task<Caderno?> ObterAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        contexto.Cadernos.FirstOrDefaultAsync(c => c.ProjetoId == projetoId, cancellationToken);

    public async Task<IReadOnlyList<Caderno>> ListarAsync(CancellationToken cancellationToken = default) =>
        await contexto.Cadernos.AsNoTracking().ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<RegistroDoCaderno>> ListarRegistrosAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        await contexto.RegistrosDoCaderno.AsNoTracking()
            .Where(r => r.ProjetoId == projetoId)
            .OrderByDescending(r => r.Ordem)
            .ToListAsync(cancellationToken);

    public Task<RegistroDoCaderno?> ObterRegistroAsync(Guid projetoId, Guid registroId, CancellationToken cancellationToken = default) =>
        contexto.RegistrosDoCaderno.FirstOrDefaultAsync(r => r.ProjetoId == projetoId && r.Id == registroId, cancellationToken);

    public Task<bool> VerificarMudancaPosteriorAsync(RegistroDoCaderno registro, CancellationToken cancellationToken = default) =>
        contexto.RegistrosDoCaderno.AnyAsync(
            r => r.ProjetoId == registro.ProjetoId && r.Tipo == registro.Tipo && r.Ordem > registro.Ordem && r.DesfeitoEm == null, cancellationToken);

    public void Adicionar(Caderno caderno) => contexto.Cadernos.Add(caderno);

    public void AdicionarRegistro(RegistroDoCaderno registro) => contexto.RegistrosDoCaderno.Add(registro);
}
