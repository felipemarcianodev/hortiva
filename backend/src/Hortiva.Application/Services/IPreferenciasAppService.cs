using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

public interface IPreferenciasAppService
{
    Task<Resultado<PreferenciasDto>> ObterAsync(CancellationToken cancellationToken = default);
    Task<Resultado<PreferenciasDto>> SalvarAsync(SalvarPreferenciasRequest? requisicao, CancellationToken cancellationToken = default);
}
