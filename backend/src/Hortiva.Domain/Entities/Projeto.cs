namespace Hortiva.Domain.Entities;

/// <summary>
/// Projeto de espaço de cultivo. O documento do simulador (cfg, seq, objs, quotes) fica inteiro em
/// <see cref="Dados"/>, guardado como JSONB (ADR-005). O backend não recalcula as regras do simulador (ADR-003).
/// </summary>
public class Projeto
{
    public Guid Id { get; private set; }
    public string Nome { get; private set; } = string.Empty;
    public string Dados { get; private set; } = "{}";
    public int Versao { get; private set; }
    public Guid? DonoId { get; private set; }
    public DateTime CriadoEm { get; private set; }
    public DateTime AtualizadoEm { get; private set; }

    private Projeto() { }

    public static Projeto Criar(string nome, string dados, DateTime agoraUtc, Guid? donoId = null)
    {
        if (string.IsNullOrWhiteSpace(nome)) throw new ArgumentException("O nome do projeto é obrigatório.", nameof(nome));
        if (string.IsNullOrWhiteSpace(dados)) throw new ArgumentException("Os dados do projeto são obrigatórios.", nameof(dados));

        return new Projeto
        {
            Id = Guid.NewGuid(),
            Nome = nome.Trim(),
            Dados = dados,
            Versao = 1,
            DonoId = donoId,
            CriadoEm = agoraUtc,
            AtualizadoEm = agoraUtc,
        };
    }
}
