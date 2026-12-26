using Hortiva.Application.Common;
using Hortiva.Application.Dtos;
using Hortiva.Application.Mcp;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Services;

public class AgenteAppService(IAgenteRepositorio agentes, IUnidadeDeTrabalho unidadeDeTrabalho, UsuarioAtual usuario, TimeProvider relogio) : IAgenteAppService
{
    private const int ChamadasNaLista = 50;

    public async Task<Resultado<IReadOnlyList<TokenDeAgenteDto>>> ListarTokensAsync(CancellationToken cancellationToken = default)
    {
        var agora = Agora();
        IReadOnlyList<TokenDeAgenteDto> dtos = (await agentes.ListarTokensAsync(cancellationToken)).Select(t => Mapear(t, agora)).ToList();
        return Resultado<IReadOnlyList<TokenDeAgenteDto>>.Ok(dtos);
    }

    public async Task<Resultado<TokenCriadoDto>> CriarTokenAsync(CriarTokenRequest? requisicao, CancellationToken cancellationToken = default)
    {
        try
        {
            var agora = Agora();
            var (token, texto) = TokenDeAgente.Criar(requisicao?.Nome, requisicao?.Escopo, requisicao?.ValidadeEmDias, agora, usuario.Exigir());
            if ((await agentes.ListarTokensAsync(cancellationToken)).Count(t => t.Vale(agora)) >= TokenDeAgente.MaximoDeAtivos)
                throw new OperacaoRecusadaException($"Já existem {TokenDeAgente.MaximoDeAtivos} tokens ativos. Revogue os que não usa mais.");
            agentes.AdicionarToken(token);
            await unidadeDeTrabalho.SalvarAsync(cancellationToken);
            return Resultado<TokenCriadoDto>.Ok(new TokenCriadoDto(Mapear(token, agora), texto));
        }
        catch (DominioException ex)
        {
            return TradutorDeErros.Traduzir<TokenCriadoDto>(ex);
        }
    }

    public async Task<Resultado<TokenDeAgenteDto>> RevogarTokenAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (await agentes.ObterTokenAsync(id, cancellationToken) is not { } token)
            return Resultado<TokenDeAgenteDto>.Falha(CodigosDeErro.NaoEncontrado, "Token não encontrado.");
        var agora = Agora();
        token.Revogar(agora);
        await unidadeDeTrabalho.SalvarAsync(cancellationToken);
        return Resultado<TokenDeAgenteDto>.Ok(Mapear(token, agora));
    }

    public async Task<Resultado<IReadOnlyList<ChamadaDeAgenteDto>>> ListarChamadasAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<ChamadaDeAgenteDto> dtos = (await agentes.ListarChamadasAsync(ChamadasNaLista, cancellationToken))
            .Select(c => new ChamadaDeAgenteDto(c.Id, c.TokenNome, c.Ferramenta, c.ProjetoId, c.Sucesso, c.Mensagem, c.DuracaoMs, c.CriadoEm)).ToList();
        return Resultado<IReadOnlyList<ChamadaDeAgenteDto>>.Ok(dtos);
    }

    public async Task<AgenteAutenticado?> AutenticarAsync(string? autorizacao, CancellationToken cancellationToken = default)
    {
        const string esquema = "Bearer ";
        if (autorizacao is null || !autorizacao.StartsWith(esquema, StringComparison.OrdinalIgnoreCase)) return null;
        var texto = autorizacao[esquema.Length..].Trim();
        if (!texto.StartsWith(TokenDeAgente.PrefixoFixo, StringComparison.Ordinal) || texto.Length > 100) return null;

        var agora = Agora();
        var token = await agentes.ObterTokenPorHashAsync(TokenDeAgente.CalcularHash(texto), cancellationToken);
        if (token is null || !token.Vale(agora)) return null;
        usuario.Definir(token.DonoId);

        // O último uso tem precisão de um minuto, para não gravar a cada chamada.
        if (token.UltimoUsoEm is null || agora - token.UltimoUsoEm > TimeSpan.FromMinutes(1))
            await agentes.MarcarUsoAsync(token.Id, agora, cancellationToken);
        return new AgenteAutenticado(token.Id, token.Nome, token.Escopo >= EnumEscopoDoAgente.Caderno);
    }

    private DateTime Agora() => relogio.GetUtcNow().UtcDateTime;

    private static TokenDeAgenteDto Mapear(TokenDeAgente t, DateTime agora) =>
        new(t.Id, t.Nome, t.Prefixo, t.Escopo, t.CriadoEm, t.ExpiraEm, t.UltimoUsoEm, t.RevogadoEm, t.Vale(agora));
}
