namespace Hortiva.Domain.Entities;

/// <summary>Item da lista de compras, identificado pela chave do protótipo (por exemplo <c>cano|25</c>). Vale para todos os projetos.</summary>
public class ItemCatalogo
{
    public const int TamanhoMaximoDaChave = 200;
    public const int TamanhoMaximoDoNome = 200;
    public const int TamanhoMaximoDaUnidade = 40;

    private readonly List<Preco> _precos = [];

    public Guid Id { get; private set; }
    public string Chave { get; private set; } = string.Empty;
    public string Nome { get; private set; } = string.Empty;
    public string Unidade { get; private set; } = string.Empty;
    public IReadOnlyCollection<Preco> Precos => _precos;

    private ItemCatalogo() { }

    public static ItemCatalogo Criar(string chave, string nome, string? unidade)
    {
        var item = new ItemCatalogo { Id = Guid.NewGuid(), Chave = ValidarChave(chave) };
        item.Descrever(nome, unidade);
        return item;
    }

    /// <summary>Atualiza nome e unidade, que vêm da lista de compras do simulador.</summary>
    public void Descrever(string nome, string? unidade)
    {
        if (string.IsNullOrWhiteSpace(nome)) throw new ArgumentException("O nome do item é obrigatório.", nameof(nome));
        var nomeLimpo = nome.Trim();
        var unidadeLimpa = unidade?.Trim() ?? string.Empty;
        if (nomeLimpo.Length > TamanhoMaximoDoNome)
            throw new ArgumentException($"O nome do item deve ter até {TamanhoMaximoDoNome} caracteres.", nameof(nome));
        if (unidadeLimpa.Length > TamanhoMaximoDaUnidade)
            throw new ArgumentException($"A unidade deve ter até {TamanhoMaximoDaUnidade} caracteres.", nameof(unidade));
        Nome = nomeLimpo;
        Unidade = unidadeLimpa;
    }

    /// <summary>Há no máximo um preço por loja: o que já existe é atualizado.</summary>
    public void DefinirPreco(Guid lojaId, decimal valor, DateTime agoraUtc)
    {
        if (lojaId == Guid.Empty) throw new ArgumentException("A loja é obrigatória.", nameof(lojaId));
        var preco = _precos.Find(p => p.LojaId == lojaId);
        if (preco is null) _precos.Add(Preco.Criar(Id, lojaId, valor, agoraUtc));
        else preco.Atualizar(valor, agoraUtc);
    }

    public void RemoverPreco(Guid lojaId) => _precos.RemoveAll(p => p.LojaId == lojaId);

    /// <summary>Já há preço nesta loja?</summary>
    public bool VerificarPreco(Guid lojaId) => _precos.Exists(p => p.LojaId == lojaId);

    public static bool VerificarChave(string? chave) =>
        !string.IsNullOrWhiteSpace(chave) && chave.Length <= TamanhoMaximoDaChave;

    private static string ValidarChave(string chave) =>
        VerificarChave(chave) ? chave : throw new ArgumentException($"A chave do item deve ter de 1 a {TamanhoMaximoDaChave} caracteres.", nameof(chave));
}
