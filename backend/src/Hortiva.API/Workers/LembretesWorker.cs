using Hortiva.Application.Common;
using Hortiva.Application.Services;

namespace Hortiva.API.Workers;

/// <summary>A cada minuto, manda os lembretes vencidos. O primeiro ciclo roda ao subir: é ele que alcança o que venceu com a API parada.</summary>
public class LembretesWorker(IServiceScopeFactory escopos, ILogger<LembretesWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Intervalo = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var relogio = new PeriodicTimer(Intervalo);
        do
        {
            try
            {
                await using var escopo = escopos.CreateAsyncScope();
                escopo.ServiceProvider.GetRequiredService<UsuarioAtual>().AgirComoSistema();
                await escopo.ServiceProvider.GetRequiredService<IEnvioLembretesAppService>().EnviarVencidosAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Falha no ciclo dos lembretes");
            }
        }
        while (await relogio.WaitForNextTickAsync(stoppingToken));
    }
}
