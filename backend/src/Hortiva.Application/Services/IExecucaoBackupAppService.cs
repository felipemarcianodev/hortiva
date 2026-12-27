namespace Hortiva.Application.Services;

/// <summary>Rotina interna, única, que executa as cópias.</summary>
public interface IExecucaoBackupAppService
{
    /// <summary>Antes de cada ciclo da rotina, que é única: o que ficou pela metade não terminou.</summary>
    Task MarcarInterrompidasAsync(CancellationToken cancellationToken = default);

    /// <summary>Executa a cópia pedida ou vencida, se houver. Verdadeiro quando uma cópia deu certo.</summary>
    Task<bool> ExecutarPendenteAsync(CancellationToken cancellationToken = default);
}
