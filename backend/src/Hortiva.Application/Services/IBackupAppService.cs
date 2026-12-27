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
}
