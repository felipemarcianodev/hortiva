using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Linha do caderno: anotação, decisão, link ou mudança de situação ou de próximo passo. Nunca é apagada nem editada;
/// desfazer só marca a data em <see cref="DesfeitoEm"/> (ADR-007).
/// </summary>
public class RegistroDoCaderno
{
    public const int TamanhoMaximoDoTexto = 4000;
    public const int TamanhoMaximoDoMotivo = 2000;
    public const int TamanhoMaximoDaUrl = 2000;

    public Guid Id { get; private set; }
    public Guid ProjetoId { get; private set; }

    /// <summary>Ordem de gravação, dada pelo banco.</summary>
    public long Ordem { get; private set; }

    public EnumTipoRegistro Tipo { get; private set; }
    public string? Texto { get; private set; }
    public string? Motivo { get; private set; }
    public string? Url { get; private set; }
    public EnumSituacaoProjeto? SituacaoAnterior { get; private set; }
    public EnumSituacaoProjeto? SituacaoNova { get; private set; }
    public string? PassoAnterior { get; private set; }
    public DateOnly? DataAnterior { get; private set; }
    public string? PassoNovo { get; private set; }
    public DateOnly? DataNova { get; private set; }
    public EnumOrigemRegistro Origem { get; private set; }
    public string? OrigemNome { get; private set; }
    public DateTime CriadoEm { get; private set; }
    public DateTime? DesfeitoEm { get; private set; }

    private RegistroDoCaderno() { }

    public static RegistroDoCaderno CriarAnotacao(Guid projetoId, string? texto, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var r = IniciarRegistro(projetoId, EnumTipoRegistro.Anotacao, origem, agoraUtc);
        r.Texto = TextoDoCaderno.LimparObrigatorio(texto, TamanhoMaximoDoTexto, "Anotação");
        return r;
    }

    public static RegistroDoCaderno CriarDecisao(Guid projetoId, string? texto, string? motivo, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var r = IniciarRegistro(projetoId, EnumTipoRegistro.Decisao, origem, agoraUtc);
        r.Texto = TextoDoCaderno.LimparObrigatorio(texto, TamanhoMaximoDoTexto, "Decisão");
        r.Motivo = TextoDoCaderno.LimparObrigatorio(motivo, TamanhoMaximoDoMotivo, "Motivo da decisão");
        return r;
    }

    public static RegistroDoCaderno CriarLink(Guid projetoId, string? url, string? texto, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var limpa = TextoDoCaderno.LimparObrigatorio(url, TamanhoMaximoDaUrl, "Link");
        if (!Uri.TryCreate(limpa, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            throw new EntradaInvalidaException("Link: use um endereço completo, que comece com http:// ou https://.");

        var r = IniciarRegistro(projetoId, EnumTipoRegistro.Link, origem, agoraUtc);
        r.Url = limpa;
        r.Texto = TextoDoCaderno.LimparOpcional(texto, TamanhoMaximoDoTexto, "Descrição do link");
        return r;
    }

    internal static RegistroDoCaderno CriarMudancaSituacao(Guid projetoId, EnumSituacaoProjeto anterior, EnumSituacaoProjeto nova, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var r = IniciarRegistro(projetoId, EnumTipoRegistro.MudancaDeSituacao, origem, agoraUtc);
        r.SituacaoAnterior = anterior;
        r.SituacaoNova = nova;
        return r;
    }

    internal static RegistroDoCaderno CriarMudancaPasso(Guid projetoId, ProximoPasso? anterior, ProximoPasso? novo, OrigemDoRegistro origem, DateTime agoraUtc)
    {
        var r = IniciarRegistro(projetoId, EnumTipoRegistro.MudancaDeProximoPasso, origem, agoraUtc);
        r.PassoAnterior = anterior?.Texto;
        r.DataAnterior = anterior?.Data;
        r.PassoNovo = novo?.Texto;
        r.DataNova = novo?.Data;
        return r;
    }

    internal void MarcarDesfeito(DateTime agoraUtc)
    {
        if (DesfeitoEm is not null) throw new OperacaoRecusadaException("Este registro já foi desfeito.");
        DesfeitoEm = agoraUtc;
    }

    private static RegistroDoCaderno IniciarRegistro(Guid projetoId, EnumTipoRegistro tipo, OrigemDoRegistro origem, DateTime agoraUtc) => new()
    {
        Id = Guid.NewGuid(),
        ProjetoId = projetoId,
        Tipo = tipo,
        Origem = origem.Tipo,
        OrigemNome = origem.Nome,
        CriadoEm = agoraUtc,
    };
}
