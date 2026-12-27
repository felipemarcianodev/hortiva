using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Pedido de token. Escopo e validade ausentes usam os padrões.</summary>
public sealed record TokenInformado(string? Nome, EnumEscopoDoAgente? Escopo, int? ValidadeEmDias);

/// <summary>O token e o texto dele, que só existe na criação.</summary>
public sealed record TokenEmitido(TokenDeAgente Token, string Texto)
{
    // O ToString do record mostraria o token num log.
    public override string ToString() => nameof(TokenEmitido);
}

/// <summary>Ações sobre os tokens dos agentes.</summary>
public class TokenAgenteService(IAgenteRepositorio agentes, IUsuarioAtual usuario, TimeProvider relogio)
{
    private const int TamanhoMaximoDoTexto = 100;

    // O último uso tem precisão de um minuto, para não gravar a cada chamada.
    private static readonly TimeSpan PrecisaoDoUso = TimeSpan.FromMinutes(1);

    /// <summary>Deixa o token pendente: quem chama grava.</summary>
    public async Task<TokenEmitido> EmitirTokenAsync(TokenInformado informado, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(informado);
        var agora = relogio.ObterAgora();
        var (token, texto) = TokenDeAgente.Criar(informado.Nome, informado.Escopo, informado.ValidadeEmDias, agora, usuario.Exigir());
        if ((await agentes.ListarTokensAsync(cancellationToken)).Count(t => t.VerificarValidade(agora)) >= TokenDeAgente.MaximoDeAtivos)
            throw new OperacaoRecusadaException($"Já existem {TokenDeAgente.MaximoDeAtivos} tokens ativos. Revogue os que não usa mais.");
        agentes.AdicionarToken(token);
        return new TokenEmitido(token, texto);
    }

    /// <summary>Deixa a mudança pendente: quem chama grava.</summary>
    public async Task<TokenDeAgente> RevogarTokenAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var token = await agentes.ObterTokenAsync(id, cancellationToken) ?? throw new RecursoNaoEncontradoException("Token não encontrado.");
        token.Revogar(relogio.ObterAgora());
        return token;
    }

    /// <summary>Procura entre os tokens de todos. Nulo quando o texto não confere ou o token venceu ou foi revogado.</summary>
    public async Task<TokenDeAgente?> ObterTokenValidoAsync(string? texto, CancellationToken cancellationToken = default)
    {
        if (texto is null || !texto.StartsWith(TokenDeAgente.PrefixoFixo, StringComparison.Ordinal) || texto.Length > TamanhoMaximoDoTexto) return null;
        var token = await agentes.ObterTokenPorHashAsync(TokenDeAgente.CalcularHash(texto), cancellationToken);
        return token is not null && token.VerificarValidade(relogio.ObterAgora()) ? token : null;
    }

    /// <summary>Grava na hora. O usuário atual já precisa ser o dono do token.</summary>
    public async Task RegistrarUsoAsync(TokenDeAgente token, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(token);
        var agora = relogio.ObterAgora();
        if (token.UltimoUsoEm is null || agora - token.UltimoUsoEm > PrecisaoDoUso) await agentes.MarcarUsoAsync(token.Id, agora, cancellationToken);
    }
}
