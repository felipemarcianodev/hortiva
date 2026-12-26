using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class LembreteRepositorio(HortivaDbContext contexto) : ILembreteRepositorio
{
    public async Task<IReadOnlyList<Lembrete>> ListarAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        await contexto.Lembretes.AsNoTracking().Where(l => l.ProjetoId == projetoId).OrderByDescending(l => l.Quando).ThenBy(l => l.Id).ToListAsync(cancellationToken);

    public Task<Lembrete?> ObterAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        contexto.Lembretes.FirstOrDefaultAsync(l => l.ProjetoId == projetoId && l.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Lembrete>> ListarAgendadosDoPassoAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        await contexto.Lembretes.Where(l => l.ProjetoId == projetoId && l.DoPasso && l.Estado == EnumEstadoDoLembrete.Agendado).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Lembrete>> ListarVencidosAsync(DateTime agoraUtc, int limite, CancellationToken cancellationToken = default) =>
        await contexto.Lembretes.Where(l => l.Estado == EnumEstadoDoLembrete.Agendado && l.ProximaTentativaEm <= agoraUtc)
            .OrderBy(l => l.ProximaTentativaEm).Take(limite).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Lembrete>> ListarInterrompidosAsync(DateTime reservadosAteUtc, CancellationToken cancellationToken = default) =>
        await contexto.Lembretes.Where(l => l.Estado == EnumEstadoDoLembrete.Enviando && l.ReservadoEm <= reservadosAteUtc).ToListAsync(cancellationToken);

    public void Adicionar(Lembrete lembrete) => contexto.Lembretes.Add(lembrete);

    public Task<ConfiguracaoDeEmail?> ObterEmailAsync(CancellationToken cancellationToken = default) =>
        contexto.ConfiguracoesDeEmail.FirstOrDefaultAsync(cancellationToken);

    public void AdicionarEmail(ConfiguracaoDeEmail configuracao) => contexto.ConfiguracoesDeEmail.Add(configuracao);

    public void RemoverEmail(ConfiguracaoDeEmail configuracao) => contexto.ConfiguracoesDeEmail.Remove(configuracao);
}
