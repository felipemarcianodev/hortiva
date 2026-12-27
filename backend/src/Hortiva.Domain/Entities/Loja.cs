namespace Hortiva.Domain.Entities;

/// <summary>
/// Loja do catálogo global de cotação. São sempre três, como no protótipo; a <see cref="Ordem"/> (1 a 3)
/// diz a coluna da loja na tabela de cotações.
/// </summary>
public class Loja
{
    public const int TamanhoMaximoDoNome = 60;
    public const int Quantidade = 3;

    public Guid Id { get; private set; }
    public string Nome { get; private set; } = string.Empty;
    public int Ordem { get; private set; }

    private Loja() { }

    public static Loja Criar(int ordem, string? nome = null)
    {
        if (ordem is < 1 or > Quantidade) throw new ArgumentOutOfRangeException(nameof(ordem), $"A ordem da loja deve ficar entre 1 e {Quantidade}.");
        var loja = new Loja { Id = Guid.NewGuid(), Ordem = ordem };
        loja.Renomear(nome ?? MontarNomePadrao(ordem));
        return loja;
    }

    public static string MontarNomePadrao(int ordem) => $"Loja {ordem}";

    /// <summary>Verdadeiro enquanto a loja ainda tem o nome de fábrica ("Loja 1", "Loja 2", "Loja 3").</summary>
    public bool TemNomePadrao => Nome == MontarNomePadrao(Ordem);

    /// <summary>Nome limpo (sem espaços nas pontas) ou nulo se estiver vazio ou passar do limite.</summary>
    public static string? NormalizarNome(string? nome)
    {
        var limpo = nome?.Trim();
        return string.IsNullOrEmpty(limpo) || limpo.Length > TamanhoMaximoDoNome ? null : limpo;
    }

    public void Renomear(string nome)
    {
        Nome = NormalizarNome(nome)
            ?? throw new ArgumentException($"O nome da loja deve ter de 1 a {TamanhoMaximoDoNome} caracteres.", nameof(nome));
    }
}
