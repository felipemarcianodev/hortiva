using Hortiva.Application.Services;

namespace Hortiva.API.Workers;

/// <summary>Executa as cópias, uma por vez: a pedida pela tela e a do horário, inclusive a que venceu com a API parada.</summary>
public class BackupWorker(IServiceScopeFactory escopos, ILogger<BackupWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Intervalo = TimeSpan.FromSeconds(10);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var relogio = new PeriodicTimer(Intervalo);
        do
        {
            // Esta rotina é a única que executa: o que está em andamento aqui parou no meio, por queda da API ou do banco.
            await TentarAsync(s => s.MarcarInterrompidasAsync(stoppingToken));
            await TentarAsync(s => s.ExecutarPendenteAsync(stoppingToken));
        }
        while (await relogio.WaitForNextTickAsync(stoppingToken));
    }

    private async Task TentarAsync(Func<IExecucaoBackupAppService, Task> acao)
    {
        try
        {
            await using var escopo = escopos.CreateAsyncScope();
            await acao(escopo.ServiceProvider.GetRequiredService<IExecucaoBackupAppService>());
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Falha no ciclo do backup");
        }
    }
}
