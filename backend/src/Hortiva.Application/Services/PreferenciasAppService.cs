using FluentValidation;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Validators;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class PreferenciasAppService(
    IPreferenciasRepositorio repositorio, PreferenciasService servicoPreferencias, IValidator<SalvarPreferenciasRequest> validador) : IPreferenciasAppService
{
    public Task<Resultado<PreferenciasDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
            new PreferenciasDto((await repositorio.ObterAsync(cancellationToken))?.Paleta ?? PreferenciasDoUsuario.PaletaPadrao));

    public Task<Resultado<PreferenciasDto>> SalvarAsync(SalvarPreferenciasRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validador.Exigir(requisicao ?? new SalvarPreferenciasRequest(null));
            return new PreferenciasDto((await servicoPreferencias.EscolherPaletaAsync(dados.Paleta!.Value, cancellationToken)).Paleta);
        });
}
