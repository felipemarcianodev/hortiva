using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface IAgenteRepositorio
{
    /// <summary>Todos os tokens, do mais novo para o mais antigo, inclusive os revogados.</summary>
    Task<IReadOnlyList<TokenDeAgente>> ListarTokensAsync(CancellationToken cancellationToken = default);

    Task<TokenDeAgente?> ObterTokenAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Procura entre os tokens de todos: é o token que diz quem é o usuário.</summary>
    Task<TokenDeAgente?> ObterTokenPorHashAsync(string hash, CancellationToken cancellationToken = default);

    void AdicionarToken(TokenDeAgente token);

    /// <summary>Marca o último uso e apaga a auditoria vencida.</summary>
    Task MarcarUsoAsync(Guid tokenId, DateTime agoraUtc, CancellationToken cancellationToken = default);

    Task<int> ContarChamadasAsync(Guid tokenId, DateTime desdeUtc, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ChamadaDeAgente>> ListarChamadasAsync(int limite, CancellationToken cancellationToken = default);

    /// <summary>Grava só a auditoria: descarta o que uma ferramenta que falhou tenha deixado pendente.</summary>
    Task RegistrarChamadaAsync(ChamadaDeAgente chamada, CancellationToken cancellationToken = default);
}
