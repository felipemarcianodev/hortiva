using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

public interface ILembreteAppService
{
    Task<Resultado<LembretesDto>> ListarAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<Resultado<LembretesDto>> CriarAsync(Guid projetoId, CriarLembreteRequest? requisicao, CancellationToken cancellationToken = default);

    Task<Resultado<LembretesDto>> CancelarAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default);

    Task<Resultado<LembretesDto>> TentarDeNovoAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default);

    /// <summary>Um ciclo do envio: manda os vencidos e devolve quantos saíram.</summary>
    Task<int> EnviarVencidosAsync(CancellationToken cancellationToken = default);
}
