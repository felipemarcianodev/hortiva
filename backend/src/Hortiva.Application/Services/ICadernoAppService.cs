using Hortiva.Application.Common;
using Hortiva.Application.Dtos;

namespace Hortiva.Application.Services;

/// <summary>Casos de uso do caderno. Toda gravação recebe o autor e devolve o caderno atualizado.</summary>
public interface ICadernoAppService
{
    Task<Resultado<CadernoDto>> AbrirAsync(Guid projetoId, CancellationToken cancellationToken = default);

    Task<Resultado<CadernoDto>> MudarSituacaoAsync(Guid projetoId, MudarSituacaoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default);

    Task<Resultado<CadernoDto>> DefinirProximoPassoAsync(Guid projetoId, DefinirProximoPassoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default);

    Task<Resultado<CadernoDto>> AcrescentarAsync(Guid projetoId, AcrescentarRegistroRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default);

    Task<Resultado<CadernoDto>> DesfazerAsync(Guid projetoId, Guid registroId, CancellationToken cancellationToken = default);
}
