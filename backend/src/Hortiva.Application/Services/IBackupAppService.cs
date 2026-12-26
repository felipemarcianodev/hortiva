using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

public interface IBackupAppService
{
    Task<Resultado<BackupDto>> ObterAsync(CancellationToken cancellationToken = default);
    Task<Resultado<BackupDto>> SalvarAsync(SalvarBackupRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<BackupDto>> TestarAsync(CancellationToken cancellationToken = default);

    /// <summary>Põe uma cópia na fila; quem executa é a rotina interna.</summary>
    Task<Resultado<BackupDto>> PedirAsync(CancellationToken cancellationToken = default);

    /// <summary>Antes de cada ciclo da rotina, que é única: o que ficou pela metade não terminou.</summary>
    Task MarcarInterrompidasAsync(CancellationToken cancellationToken = default);

    /// <summary>Executa a cópia pedida ou vencida, se houver. Verdadeiro quando uma cópia deu certo.</summary>
    Task<bool> ExecutarPendenteAsync(CancellationToken cancellationToken = default);
}
