using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface IBackupRepositorio
{
    Task<ConfiguracaoDeBackup?> ObterConfiguracaoAsync(CancellationToken cancellationToken = default);

    void AdicionarConfiguracao(ConfiguracaoDeBackup configuracao);

    /// <summary>As últimas execuções, da mais nova para a mais antiga.</summary>
    Task<IReadOnlyList<ExecucaoDeBackup>> ListarExecucoesAsync(int limite, CancellationToken cancellationToken = default);

    Task<DateTime?> ObterUltimaCopiaAsync(CancellationToken cancellationToken = default);

    void AdicionarExecucao(ExecucaoDeBackup execucao);
}
