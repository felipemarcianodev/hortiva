namespace Hortiva.Domain.Entities;

/// <summary>Instantâneo imutável do projeto, gravado a cada salvamento (inclusive a versão 1).</summary>
public class ProjetoVersao
{
    public Guid Id { get; private set; }
    public Guid ProjetoId { get; private set; }
    public int Versao { get; private set; }
    public string Dados { get; private set; } = "{}";
    public DateTime CriadoEm { get; private set; }

    private ProjetoVersao() { }

    public static ProjetoVersao Criar(Guid projetoId, int versao, string dados, DateTime criadoEmUtc) => new()
    {
        Id = Guid.NewGuid(),
        ProjetoId = projetoId,
        Versao = versao,
        Dados = dados,
        CriadoEm = criadoEmUtc,
    };
}
