using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class BackupRepositorio(HortivaDbContext contexto) : IBackupRepositorio
{
    public Task<ConfiguracaoDeBackup?> ObterConfiguracaoAsync(CancellationToken cancellationToken = default) =>
        contexto.ConfiguracoesDeBackup.FirstOrDefaultAsync(cancellationToken);

    public void AdicionarConfiguracao(ConfiguracaoDeBackup configuracao) => contexto.ConfiguracoesDeBackup.Add(configuracao);

    public async Task<IReadOnlyList<ExecucaoDeBackup>> ListarExecucoesAsync(int limite, CancellationToken cancellationToken = default) =>
        await contexto.ExecucoesDeBackup.OrderByDescending(e => e.CriadaEm).Take(limite).ToListAsync(cancellationToken);

    public Task<DateTime?> ObterUltimaCopiaAsync(CancellationToken cancellationToken = default) =>
        contexto.ExecucoesDeBackup.Where(e => e.Estado == EnumEstadoDoBackup.Sucesso).MaxAsync(e => e.TerminadaEm, cancellationToken);

    public void AdicionarExecucao(ExecucaoDeBackup execucao) => contexto.ExecucoesDeBackup.Add(execucao);
}
