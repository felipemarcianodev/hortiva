using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

public interface IProjetoAppService
{
    Task<Resultado<IReadOnlyList<ProjetoResumoDto>>> ListarAsync(CancellationToken cancellationToken = default);
    Task<Resultado<ProjetoDto>> CriarAsync(CriarProjetoRequest? requisicao, CancellationToken cancellationToken = default);

    /// <summary>Cria um projeto do tipo ideia, sem montagem. Criada por um agente, a ideia já nasce com uma anotação que diz isso.</summary>
    Task<Resultado<ProjetoDto>> CriarIdeiaAsync(CriarIdeiaRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default);
    Task<Resultado<ProjetoDto>> AbrirAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Resultado<bool>> ExcluirAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Resultado<ProjetoDto>> SalvarAsync(Guid id, SalvarProjetoRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<ProjetoDto>> ImportarAsync(ImportarProjetoRequest? requisicao, CancellationToken cancellationToken = default);
    Task<Resultado<IReadOnlyList<VersaoResumoDto>>> ListarVersoesAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Resultado<ProjetoDto>> RestaurarAsync(Guid id, Guid versaoId, RestaurarVersaoRequest? requisicao, CancellationToken cancellationToken = default);
}
