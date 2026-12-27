using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class CadernoAppService(
    ICadernoRepositorio cadernos,
    ProjetoService servicoProjetos,
    CadernoService servicoCadernos,
    IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<MudarSituacaoRequest> validadorSituacao,
    IValidator<DefinirProximoPassoRequest> validadorPasso,
    IValidator<AcrescentarRegistroRequest> validadorRegistro) : ICadernoAppService
{
    public Task<Resultado<CadernoDto>> AbrirAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, null, cancellationToken);

    public Task<Resultado<CadernoDto>> MudarSituacaoAsync(Guid projetoId, MudarSituacaoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, caderno =>
        {
            var dados = validadorSituacao.Exigir(requisicao ?? new MudarSituacaoRequest(null));
            return servicoCadernos.MudarSituacaoAsync(caderno, dados.Situacao!.Value, autor.Origem, cancellationToken);
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> DefinirProximoPassoAsync(Guid projetoId, DefinirProximoPassoRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, caderno =>
        {
            var dados = validadorPasso.Exigir(requisicao, "Informe o próximo passo.");
            return servicoCadernos.DefinirProximoPassoAsync(caderno, dados.Texto, dados.Data, autor.Origem, cancellationToken);
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> AcrescentarAsync(Guid projetoId, AcrescentarRegistroRequest? requisicao, AutorDaGravacao autor, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, _ =>
        {
            var dados = validadorRegistro.Exigir(requisicao ?? new AcrescentarRegistroRequest(null, null, null, null));
            servicoCadernos.AcrescentarRegistro(projetoId, CadernoAdapter.ConverterRequisicao(dados), autor.Origem);
            return Task.CompletedTask;
        }, cancellationToken);

    public Task<Resultado<CadernoDto>> DesfazerAsync(Guid projetoId, Guid registroId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, caderno => servicoCadernos.DesfazerRegistroAsync(caderno, registroId, cancellationToken), cancellationToken);

    /// <summary>Projeto que não existe responde antes de a entrada ser conferida. Toda ação devolve o caderno inteiro, já atualizado.</summary>
    private Task<Resultado<CadernoDto>> ExecutarAsync(Guid projetoId, Func<Caderno, Task>? mudanca, CancellationToken cancellationToken) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var projeto = await servicoProjetos.ObterProjetoAsync(projetoId, cancellationToken);
            var caderno = await servicoCadernos.ObterCadernoAsync(projetoId, cancellationToken);
            if (mudanca is not null)
            {
                await mudanca(caderno);
                await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            }
            return CadernoAdapter.ConverterCaderno(projeto, caderno, await cadernos.ListarRegistrosAsync(projetoId, cancellationToken));
        });
}
