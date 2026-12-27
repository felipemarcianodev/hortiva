using System.Text.Json;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Tests.Dominio;

public class PrecoImportacaoServiceTests
{
    private static readonly DateTime Agora = new(2026, 12, 18, 12, 0, 0, DateTimeKind.Utc);
    private readonly PrecoImportacaoService _servico = new();

    private static List<Loja> TresLojas() => [Loja.Criar(1), Loja.Criar(2), Loja.Criar(3)];

    private static JsonElement J(string json) => JsonDocument.Parse(json).RootElement.Clone();

    private static Dictionary<string, IReadOnlyList<JsonElement>> Precos(string chave, params string[] valores) =>
        new() { [chave] = valores.Select(J).ToList() };

    [Fact]
    public void Importar_ItemNovo_CriaItemEPrecosNasLojasDaOrdem()
    {
        var lojas = TresLojas();

        var r = _servico.Importar(lojas, [], [], Precos("cano|25", "40", "\"42.5\"", "\"\""), Agora);

        Assert.Equal(2, r.PrecosCriados);
        var item = Assert.Single(r.ItensNovos);
        Assert.Equal("cano|25", item.Chave);
        Assert.Equal(40m, item.Precos.Single(p => p.LojaId == lojas[0].Id).Valor);
        Assert.Equal(42.5m, item.Precos.Single(p => p.LojaId == lojas[1].Id).Valor);
        Assert.DoesNotContain(item.Precos, p => p.LojaId == lojas[2].Id);
    }

    [Fact]
    public void Importar_PrecoJaExistente_NaoSobrescreve()
    {
        var lojas = TresLojas();
        var item = ItemCatalogo.Criar("cano|25", "Cano 25", "barra");
        var existente = Preco.Criar(item.Id, lojas[0].Id, 10m, Agora);
        PreencherPrecos(item, existente);

        var r = _servico.Importar(lojas, [item], [], Precos("cano|25", "99", "5", "\"\""), Agora);

        Assert.Equal(1, r.PrecosCriados);
        Assert.Empty(r.ItensNovos);
        Assert.Equal(10m, existente.Valor);
        Assert.Equal([lojas[0].Id, lojas[1].Id], item.Precos.Select(p => p.LojaId));
    }

    [Theory]
    [InlineData("\"\"")]
    [InlineData("null")]
    [InlineData("\"abc\"")]
    [InlineData("0")]
    [InlineData("-3")]
    [InlineData("\"0\"")]
    [InlineData("\"-1.5\"")]
    [InlineData("true")]
    [InlineData("[1]")]
    [InlineData("{}")]
    [InlineData("0.001")]
    public void InterpretarValor_Invalido_DevolveNulo(string json)
    {
        Assert.Null(PrecoImportacaoService.InterpretarValor(J(json)));
    }

    [Theory]
    [InlineData("12", 12)]
    [InlineData("12.345", 12.35)]
    [InlineData("\"7.5\"", 7.5)]
    [InlineData("\" 3 \"", 3)]
    public void InterpretarValor_NumeroOuTextoNumerico_DevolveEmCentavos(string json, double esperado)
    {
        Assert.Equal((decimal)esperado, PrecoImportacaoService.InterpretarValor(J(json)));
    }

    [Fact]
    public void Importar_ItemSoComValoresInvalidos_NaoCriaItem()
    {
        var r = _servico.Importar(TresLojas(), [], [], Precos("x|1", "\"\"", "null", "\"abc\""), Agora);

        Assert.Equal(0, r.PrecosCriados);
        Assert.Empty(r.ItensNovos);
    }

    [Fact]
    public void Importar_NomesPadrao_RenomeiaSoLojasComNomePadrao()
    {
        var lojas = new List<Loja> { Loja.Criar(1), Loja.Criar(2, "Casa Verde"), Loja.Criar(3) };

        var r = _servico.Importar(lojas, [], ["Leroy", "Outra", "  Loja 3  "], new Dictionary<string, IReadOnlyList<JsonElement>>(), Agora);

        Assert.Equal(1, r.LojasRenomeadas);
        Assert.Equal("Leroy", lojas[0].Nome);
        Assert.Equal("Casa Verde", lojas[1].Nome);
        Assert.Equal("Loja 3", lojas[2].Nome);
    }

    [Fact]
    public void Importar_NomeVazioOuLongoDemais_Ignora()
    {
        var lojas = TresLojas();

        var r = _servico.Importar(lojas, [], ["", null, new string('a', 61)], new Dictionary<string, IReadOnlyList<JsonElement>>(), Agora);

        Assert.Equal(0, r.LojasRenomeadas);
        Assert.All(lojas, l => Assert.True(l.TemNomePadrao));
    }

    [Fact]
    public void Importar_MaisDeTresValores_IgnoraOsExtras()
    {
        var r = _servico.Importar(TresLojas(), [], [], Precos("x|1", "1", "2", "3", "4"), Agora);

        Assert.Equal(3, r.PrecosCriados);
    }

    [Fact]
    public void ItemCatalogo_DefinirPreco_MantemUmSoPorLoja()
    {
        var item = ItemCatalogo.Criar("a|1", "Item", null);
        Guid loja = Guid.NewGuid(), outra = Guid.NewGuid();

        item.DefinirPreco(loja, 10m, Agora);
        item.DefinirPreco(outra, 20m, Agora);
        item.DefinirPreco(loja, 12m, Agora.AddDays(1));

        Assert.Equal(2, item.Precos.Count);
        Assert.Equal((12m, Agora.AddDays(1)), item.Precos.Where(p => p.LojaId == loja).Select(p => (p.Valor, p.AtualizadoEm)).Single());
        Assert.Throws<ArgumentException>(() => item.DefinirPreco(Guid.Empty, 1m, Agora));

        item.RemoverPreco(loja);
        Assert.False(item.VerificarPreco(loja));
        Assert.True(item.VerificarPreco(outra));
    }

    [Fact]
    public void Preco_ValorZeroOuNegativo_Lanca()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Preco.Criar(Guid.NewGuid(), Guid.NewGuid(), 0m, Agora));
        Assert.Throws<ArgumentOutOfRangeException>(() => Preco.Criar(Guid.NewGuid(), Guid.NewGuid(), -1m, Agora));
    }

    [Fact]
    public void Loja_Renomear_ValidaTamanho()
    {
        var loja = Loja.Criar(1);

        Assert.Throws<ArgumentException>(() => loja.Renomear("  "));
        Assert.Throws<ArgumentException>(() => loja.Renomear(new string('a', 61)));
        loja.Renomear("  Casa  ");
        Assert.Equal("Casa", loja.Nome);
        Assert.False(loja.TemNomePadrao);
    }

    [Fact]
    public void ItemCatalogo_Descrever_ExigeNomeELimitaUnidade()
    {
        var item = ItemCatalogo.Criar("a|1", "Item", null);

        Assert.Equal(string.Empty, item.Unidade);
        Assert.Throws<ArgumentException>(() => item.Descrever(" ", "un."));
        Assert.Throws<ArgumentException>(() => item.Descrever("Item", new string('u', 41)));
        Assert.Throws<ArgumentException>(() => ItemCatalogo.Criar(" ", "Item", null));
    }

    // O item guarda os preços numa lista privada preenchida pelo EF; no teste de unidade usamos reflexão.
    private static void PreencherPrecos(ItemCatalogo item, params Preco[] precos)
    {
        var campo = typeof(ItemCatalogo).GetField("_precos", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance)!;
        ((List<Preco>)campo.GetValue(item)!).AddRange(precos);
    }
}
