using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface IPreferenciasRepositorio
{
    /// <summary>Preferências de quem entrou, ou nulo se nada foi escolhido ainda.</summary>
    Task<PreferenciasDoUsuario?> ObterAsync(CancellationToken cancellationToken = default);

    /// <summary>Cria ou atualiza numa instrução só: dois aparelhos podem fazer a primeira escolha ao mesmo tempo.</summary>
    Task GravarAsync(PreferenciasDoUsuario preferencias, CancellationToken cancellationToken = default);
}
