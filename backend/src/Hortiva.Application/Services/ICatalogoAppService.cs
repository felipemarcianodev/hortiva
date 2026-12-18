using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

public interface ICatalogoAppService
{
    Task<Resultado<IReadOnlyList<LojaDto>>> ListarLojasAsync(CancellationToken cancellationToken = default);
    Task<Resultado<LojaDto>> RenomearLojaAsync(Guid id, RenomearLojaRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<IReadOnlyList<PrecoDoItemDto>>> ConsultarPrecosAsync(ConsultarPrecosRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<PrecoDoItemDto>> DefinirPrecoAsync(DefinirPrecoRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<ImportacaoDePrecosDto>> ImportarPrecosAsync(ImportarPrecosRequest? requisicao, CancellationToken cancellationToken = default);
}
