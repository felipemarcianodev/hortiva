namespace Hortiva.Domain.Entities;

/// <summary>Auditoria de uma chamada de ferramenta pelo MCP. Nunca guarda o token nem o texto enviado.</summary>
public class ChamadaDeAgente
{
    public const int DiasGuardados = 180;
    public const int MaximoPorDia = 500;
    public const int TamanhoMaximoDaMensagem = 300;

    public long Id { get; private set; }
    public Guid TokenId { get; private set; }
    public string TokenNome { get; private set; } = string.Empty;
    public string Ferramenta { get; private set; } = string.Empty;
    public Guid? ProjetoId { get; private set; }
    public bool Sucesso { get; private set; }
    public string? Mensagem { get; private set; }
    public int DuracaoMs { get; private set; }
    public DateTime CriadoEm { get; private set; }

    private ChamadaDeAgente() { }

    public static ChamadaDeAgente Registrar(Guid tokenId, string tokenNome, string ferramenta, Guid? projetoId, string? erro, long duracaoMs, DateTime agoraUtc) => new()
    {
        TokenId = tokenId,
        TokenNome = tokenNome,
        Ferramenta = ferramenta,
        ProjetoId = projetoId,
        Sucesso = erro is null,
        Mensagem = erro is { Length: > TamanhoMaximoDaMensagem } ? erro[..TamanhoMaximoDaMensagem] : erro,
        DuracaoMs = (int)Math.Min(duracaoMs, int.MaxValue),
        CriadoEm = agoraUtc,
    };
}
