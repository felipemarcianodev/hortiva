using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Ações sobre as preferências de quem entrou.</summary>
public class PreferenciasService(IPreferenciasRepositorio repositorio, IUsuarioAtual usuario, TimeProvider relogio)
{
    /// <summary>Grava na hora, numa instrução só.</summary>
    public async Task<PreferenciasDoUsuario> EscolherPaletaAsync(EnumPaleta paleta, CancellationToken cancellationToken = default)
    {
        var preferencias = new PreferenciasDoUsuario(usuario.Exigir());
        preferencias.EscolherPaleta(paleta, relogio.ObterAgora());
        await repositorio.GravarAsync(preferencias, cancellationToken);
        return preferencias;
    }
}
