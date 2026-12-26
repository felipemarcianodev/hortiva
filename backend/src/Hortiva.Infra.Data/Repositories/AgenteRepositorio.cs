using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class AgenteRepositorio(HortivaDbContext contexto) : IAgenteRepositorio
{
    public async Task<IReadOnlyList<TokenDeAgente>> ListarTokensAsync(CancellationToken cancellationToken = default) =>
        await contexto.TokensDeAgente.AsNoTracking().OrderByDescending(t => t.CriadoEm).ToListAsync(cancellationToken);

    public Task<TokenDeAgente?> ObterTokenAsync(Guid id, CancellationToken cancellationToken = default) =>
        contexto.TokensDeAgente.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

    public Task<TokenDeAgente?> ObterTokenPorHashAsync(string hash, CancellationToken cancellationToken = default) =>
        contexto.TokensDeAgente.IgnoreQueryFilters().AsNoTracking().FirstOrDefaultAsync(t => t.Hash == hash, cancellationToken);

    public void AdicionarToken(TokenDeAgente token) => contexto.TokensDeAgente.Add(token);

    public async Task MarcarUsoAsync(Guid tokenId, DateTime agoraUtc, CancellationToken cancellationToken = default)
    {
        await contexto.TokensDeAgente.Where(t => t.Id == tokenId)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UltimoUsoEm, agoraUtc), cancellationToken);
        var limite = agoraUtc.AddDays(-ChamadaDeAgente.DiasGuardados);
        await contexto.ChamadasDeAgente.Where(c => c.CriadoEm < limite).ExecuteDeleteAsync(cancellationToken);
    }

    public Task<int> ContarChamadasAsync(Guid tokenId, DateTime desdeUtc, CancellationToken cancellationToken = default) =>
        contexto.ChamadasDeAgente.CountAsync(c => c.TokenId == tokenId && c.CriadoEm >= desdeUtc, cancellationToken);

    public async Task<IReadOnlyList<ChamadaDeAgente>> ListarChamadasAsync(int limite, CancellationToken cancellationToken = default) =>
        await contexto.ChamadasDeAgente.AsNoTracking().OrderByDescending(c => c.Id).Take(limite).ToListAsync(cancellationToken);

    public async Task RegistrarChamadaAsync(ChamadaDeAgente chamada, CancellationToken cancellationToken = default)
    {
        contexto.ChangeTracker.Clear();
        contexto.ChamadasDeAgente.Add(chamada);
        await contexto.SaveChangesAsync(cancellationToken);
    }
}
