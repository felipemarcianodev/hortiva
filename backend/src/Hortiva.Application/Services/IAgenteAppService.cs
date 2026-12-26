using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Mcp;

namespace Hortiva.Application.Services;

/// <summary>Tokens dos agentes que usam o servidor MCP e a auditoria das chamadas.</summary>
public interface IAgenteAppService
{
    Task<Resultado<IReadOnlyList<TokenDeAgenteDto>>> ListarTokensAsync(CancellationToken cancellationToken = default);

    Task<Resultado<TokenCriadoDto>> CriarTokenAsync(CriarTokenRequest? requisicao, CancellationToken cancellationToken = default);

    Task<Resultado<TokenDeAgenteDto>> RevogarTokenAsync(Guid id, CancellationToken cancellationToken = default);

    Task<Resultado<IReadOnlyList<ChamadaDeAgenteDto>>> ListarChamadasAsync(CancellationToken cancellationToken = default);

    /// <summary>Lê o cabeçalho Authorization. Nulo quando o token falta, não confere, venceu ou foi revogado.</summary>
    Task<AgenteAutenticado?> AutenticarAsync(string? autorizacao, CancellationToken cancellationToken = default);
}
