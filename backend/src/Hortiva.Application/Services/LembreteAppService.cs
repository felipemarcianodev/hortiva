using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class LembreteAppService(
    ILembreteRepositorio lembretes, CadernoService servicoCadernos, LembreteService servicoLembretes, IUnidadeDeTrabalho unidadeDeTrabalho,
    IValidator<CriarLembreteRequest> validador) : ILembreteAppService
{
    public Task<Resultado<LembretesDto>> ListarAsync(Guid projetoId, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, null, cancellationToken);

    public Task<Resultado<LembretesDto>> CriarAsync(Guid projetoId, CriarLembreteRequest? requisicao, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, caderno =>
        {
            var dados = validador.Exigir(requisicao ?? new CriarLembreteRequest(null, false, null));
            return servicoLembretes.AgendarLembreteAsync(caderno, LembreteAdapter.ConverterRequisicao(dados), cancellationToken);
        }, cancellationToken);

    public Task<Resultado<LembretesDto>> CancelarAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, _ => servicoLembretes.CancelarLembreteAsync(projetoId, id, cancellationToken), cancellationToken);

    public Task<Resultado<LembretesDto>> ReagendarAsync(Guid projetoId, Guid id, CancellationToken cancellationToken = default) =>
        ExecutarAsync(projetoId, _ => servicoLembretes.ReagendarLembreteAsync(projetoId, id, cancellationToken), cancellationToken);

    /// <summary>Projeto que não existe responde antes de a entrada ser conferida. Toda ação devolve a lista já atualizada.</summary>
    private Task<Resultado<LembretesDto>> ExecutarAsync(Guid projetoId, Func<Caderno, Task>? mudanca, CancellationToken cancellationToken) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var caderno = await servicoCadernos.ObterCadernoAsync(projetoId, cancellationToken);
            if (mudanca is not null)
            {
                await mudanca(caderno);
                await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            }
            var emailConfigurado = await lembretes.ObterEmailAsync(cancellationToken) is not null;
            return LembreteAdapter.ConverterLista(emailConfigurado, await lembretes.ListarAsync(projetoId, cancellationToken));
        });
}
