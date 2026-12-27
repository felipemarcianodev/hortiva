using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Mcp;
using Hortiva.Application.Validators;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

public class AgenteAppService(
    IAgenteRepositorio agentes, TokenAgenteService servicoTokens, IUnidadeDeTrabalho unidadeDeTrabalho, UsuarioAtual usuario,
    IValidator<CriarTokenRequest> validador, TimeProvider relogio) : IAgenteAppService
{
    private const int LimiteChamadas = 50;

    public Task<Resultado<IReadOnlyList<TokenDeAgenteDto>>> ListarTokensAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<TokenDeAgenteDto>>(async () =>
        {
            var agora = relogio.ObterAgora();
            return (await agentes.ListarTokensAsync(cancellationToken)).Select(t => AgenteAdapter.ConverterToken(t, agora)).ToList();
        });

    public Task<Resultado<TokenCriadoDto>> CriarTokenAsync(CriarTokenRequest? requisicao, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var dados = validador.Exigir(requisicao ?? new CriarTokenRequest(null, null, null));
            var emitido = await servicoTokens.EmitirTokenAsync(AgenteAdapter.ConverterRequisicao(dados), cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return new TokenCriadoDto(AgenteAdapter.ConverterToken(emitido.Token, relogio.ObterAgora()), emitido.Texto);
        });

    public Task<Resultado<TokenDeAgenteDto>> RevogarTokenAsync(Guid id, CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync(async () =>
        {
            var token = await servicoTokens.RevogarTokenAsync(id, cancellationToken);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return AgenteAdapter.ConverterToken(token, relogio.ObterAgora());
        });

    public Task<Resultado<IReadOnlyList<ChamadaDeAgenteDto>>> ListarChamadasAsync(CancellationToken cancellationToken = default) =>
        CasoUso.ExecutarAsync<IReadOnlyList<ChamadaDeAgenteDto>>(async () =>
            (await agentes.ListarChamadasAsync(LimiteChamadas, cancellationToken)).Select(AgenteAdapter.ConverterChamada).ToList());

    public async Task<AgenteAutenticado?> AutenticarAsync(string? autorizacao, CancellationToken cancellationToken = default)
    {
        if (await servicoTokens.ObterTokenValidoAsync(AgenteAdapter.ExtrairToken(autorizacao), cancellationToken) is not { } token) return null;
        // O token diz quem é o usuário: daqui em diante, o banco só mostra o que é dele.
        usuario.Definir(token.DonoId);
        await servicoTokens.RegistrarUsoAsync(token, cancellationToken);
        return AgenteAdapter.ConverterAgente(token);
    }
}
