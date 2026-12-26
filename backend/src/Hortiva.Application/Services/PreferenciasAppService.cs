using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Services;

public class PreferenciasAppService(
    IPreferenciasRepositorio repositorio, UsuarioAtual usuario, TimeProvider relogio) : IPreferenciasAppService
{
    public async Task<Resultado<PreferenciasDto>> ObterAsync(CancellationToken cancellationToken = default) =>
        Resultado<PreferenciasDto>.Ok(new PreferenciasDto((await repositorio.ObterAsync(cancellationToken))?.Paleta ?? PreferenciasDoUsuario.PaletaPadrao));

    public async Task<Resultado<PreferenciasDto>> SalvarAsync(SalvarPreferenciasRequest? requisicao, CancellationToken cancellationToken = default)
    {
        try
        {
            var preferencias = new PreferenciasDoUsuario(usuario.Exigir());
            preferencias.EscolherPaleta(requisicao?.Paleta, relogio.GetUtcNow().UtcDateTime);
            await repositorio.GravarAsync(preferencias, cancellationToken);
            return Resultado<PreferenciasDto>.Ok(new PreferenciasDto(preferencias.Paleta));
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<PreferenciasDto>(ex);
        }
    }
}
