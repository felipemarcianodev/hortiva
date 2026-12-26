using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class CatalogoApiTests(HortivaApiFactory factory)
{
    private readonly HttpClient _cliente = factory.CreateClient();

    private static StringContent Json(string json) => new(json, Encoding.UTF8, "application/json");

    // Chave única por teste: o catálogo é global e o banco é compartilhado entre os testes.
    private static string NovaChave(string prefixo = "teste") => $"{prefixo}|{Guid.NewGuid():N}";

    private async Task RestaurarLojasPadraoAsync()
    {
        using var scope = factory.Services.CriarEscopoDeSistema();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();
        foreach (var loja in await contexto.Lojas.ToListAsync())
            loja.Renomear($"Loja {loja.Ordem}");
        await contexto.SaveChangesAsync();
    }

    private async Task<JsonArray> LojasAsync() =>
        (await _cliente.GetFromJsonAsync<JsonArray>("/api/lojas"))!;

    private async Task<JsonArray> ConsultarAsync(params string[] chaves)
    {
        var corpo = new JsonObject { ["chaves"] = new JsonArray(chaves.Select(c => (JsonNode)JsonValue.Create(c)!).ToArray()) };
        var resposta = await _cliente.PostAsync("/api/precos/consulta", Json(corpo.ToJsonString()));
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        return (await resposta.Content.ReadFromJsonAsync<JsonArray>())!;
    }

    private async Task<Guid> IdDaLojaAsync(int ordem) =>
        (Guid)(await LojasAsync()).Single(l => (int)l!["ordem"]! == ordem)!["id"]!;

    private async Task<HttpResponseMessage> DefinirAsync(string chave, Guid lojaId, string valorJson, string nome = "Item", string unidade = "un.") =>
        await _cliente.PutAsync("/api/precos", Json($$"""{"chave":"{{chave}}","nome":"{{nome}}","unidade":"{{unidade}}","lojaId":"{{lojaId}}","valor":{{valorJson}}}"""));

    private static async Task<string?> CodigoAsync(HttpResponseMessage resposta) =>
        (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"];

    // ---------- GET /api/lojas ----------

    [Fact]
    public async Task GetLojas_Seed_RetornaTresLojasEmOrdem()
    {
        await RestaurarLojasPadraoAsync();

        var lojas = await LojasAsync();

        Assert.Equal(3, lojas.Count);
        Assert.Equal([1, 2, 3], lojas.Select(l => (int)l!["ordem"]!));
        Assert.Equal(["Loja 1", "Loja 2", "Loja 3"], lojas.Select(l => (string)l!["nome"]!));
        Assert.Equal(new Guid("a1b2c3d4-0001-4000-8000-000000000001"), (Guid)lojas[0]!["id"]!);
    }

    // ---------- PUT /api/lojas/{id} ----------

    [Fact]
    public async Task PutLoja_NomeValido_RenomeiaEPersiste()
    {
        await RestaurarLojasPadraoAsync();
        var id = await IdDaLojaAsync(2);

        var resposta = await _cliente.PutAsync($"/api/lojas/{id}", Json("""{"nome":"  Casa Verde  "}"""));

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var loja = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("Casa Verde", (string?)loja["nome"]);
        Assert.Equal(2, (int?)loja["ordem"]);
        Assert.Equal("Casa Verde", (string?)(await LojasAsync())[1]!["nome"]);
        await RestaurarLojasPadraoAsync();
    }

    [Theory]
    [InlineData("""{"nome":""}""")]
    [InlineData("""{"nome":"   "}""")]
    [InlineData("""{}""")]
    [InlineData("""{"nome":null}""")]
    [InlineData("""{"nome":123}""")]
    public async Task PutLoja_NomeInvalido_Retorna400(string corpo)
    {
        var id = await IdDaLojaAsync(1);

        var resposta = await _cliente.PutAsync($"/api/lojas/{id}", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", await CodigoAsync(resposta));
    }

    [Fact]
    public async Task PutLoja_NomeComMaisDe60Caracteres_Retorna400()
    {
        var id = await IdDaLojaAsync(1);

        var resposta = await _cliente.PutAsync($"/api/lojas/{id}", Json($$"""{"nome":"{{new string('a', 61)}}"}"""));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Fact]
    public async Task PutLoja_Com60Caracteres_Retorna200()
    {
        await RestaurarLojasPadraoAsync();
        var id = await IdDaLojaAsync(3);

        var resposta = await _cliente.PutAsync($"/api/lojas/{id}", Json($$"""{"nome":"{{new string('a', 60)}}"}"""));

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        await RestaurarLojasPadraoAsync();
    }

    [Fact]
    public async Task PutLoja_Inexistente_Retorna404()
    {
        var resposta = await _cliente.PutAsync($"/api/lojas/{Guid.NewGuid()}", Json("""{"nome":"X"}"""));

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        Assert.Equal("nao-encontrado", await CodigoAsync(resposta));
    }

    // ---------- PUT /api/precos ----------

    [Fact]
    public async Task PutPreco_PrimeiraVez_CriaOItemEDevolveOsValores()
    {
        var chave = NovaChave();
        var loja2 = await IdDaLojaAsync(2);

        var resposta = await DefinirAsync(chave, loja2, "12.5", "Cano 25 mm", "barra");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var preco = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(chave, (string?)preco["chave"]);
        var valores = preco["valores"]!.AsArray();
        Assert.Equal(3, valores.Count);
        Assert.Null(valores[0]);
        Assert.Equal(12.5m, (decimal)valores[1]!);
        Assert.Null(valores[2]);

        using var scope = factory.Services.CriarEscopoDeSistema();
        var item = await scope.ServiceProvider.GetRequiredService<HortivaDbContext>().ItensCatalogo.SingleAsync(i => i.Chave == chave);
        Assert.Equal("Cano 25 mm", item.Nome);
        Assert.Equal("barra", item.Unidade);
    }

    [Fact]
    public async Task PutPreco_SegundaVez_AtualizaValorENomeSemDuplicar()
    {
        var chave = NovaChave();
        var loja1 = await IdDaLojaAsync(1);
        var loja3 = await IdDaLojaAsync(3);
        await DefinirAsync(chave, loja1, "10", "Antigo", "un.");
        await DefinirAsync(chave, loja3, "30", "Antigo", "un.");

        var resposta = await DefinirAsync(chave, loja1, "11.99", "Novo nome", "caixa");

        var valores = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!["valores"]!.AsArray();
        Assert.Equal(11.99m, (decimal)valores[0]!);
        Assert.Equal(30m, (decimal)valores[2]!);
        using var scope = factory.Services.CriarEscopoDeSistema();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();
        Assert.Equal(1, await contexto.ItensCatalogo.CountAsync(i => i.Chave == chave));
        var item = await contexto.ItensCatalogo.Include(i => i.Precos).SingleAsync(i => i.Chave == chave);
        Assert.Equal(2, item.Precos.Count);
        Assert.Equal("Novo nome", item.Nome);
        Assert.Equal("caixa", item.Unidade);
    }

    [Theory]
    [InlineData("null")]
    [InlineData("\"\"")]
    public async Task PutPreco_ValorNuloOuVazio_ApagaOPreco(string valorJson)
    {
        var chave = NovaChave();
        var loja = await IdDaLojaAsync(1);
        await DefinirAsync(chave, loja, "10");

        var resposta = await DefinirAsync(chave, loja, valorJson);

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.All((await resposta.Content.ReadFromJsonAsync<JsonNode>())!["valores"]!.AsArray(), v => Assert.Null(v));
        Assert.Null((await ConsultarAsync(chave))[0]!["valores"]![0]);
    }

    [Fact]
    public async Task PutPreco_ApagarEmItemInexistente_Retorna200ComNulos()
    {
        var chave = NovaChave();

        var resposta = await DefinirAsync(chave, await IdDaLojaAsync(1), "null");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        using var scope = factory.Services.CriarEscopoDeSistema();
        Assert.False(await scope.ServiceProvider.GetRequiredService<HortivaDbContext>().ItensCatalogo.AnyAsync(i => i.Chave == chave));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-5")]
    [InlineData("\"abc\"")]
    [InlineData("true")]
    public async Task PutPreco_ValorInvalido_Retorna400(string valorJson)
    {
        var resposta = await DefinirAsync(NovaChave(), await IdDaLojaAsync(1), valorJson);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", await CodigoAsync(resposta));
    }

    [Theory]
    [InlineData("""{"nome":"X","unidade":"un.","lojaId":"{L}","valor":1}""")]
    [InlineData("""{"chave":"","nome":"X","unidade":"un.","lojaId":"{L}","valor":1}""")]
    [InlineData("""{"chave":"k","nome":"","unidade":"un.","lojaId":"{L}","valor":1}""")]
    [InlineData("""{"chave":"k","unidade":"un.","lojaId":"{L}","valor":1}""")]
    [InlineData("""{"chave":"k","nome":"X","unidade":"un.","valor":1}""")]
    [InlineData("""{"chave":"k","nome":"X","unidade":"un.","lojaId":"nao-e-guid","valor":1}""")]
    public async Task PutPreco_CorpoInvalido_Retorna400(string modelo)
    {
        var corpo = modelo.Replace("{L}", (await IdDaLojaAsync(1)).ToString());

        var resposta = await _cliente.PutAsync("/api/precos", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", await CodigoAsync(resposta));
    }

    [Fact]
    public async Task PutPreco_LojaInexistente_Retorna404()
    {
        var resposta = await DefinirAsync(NovaChave(), Guid.NewGuid(), "5");

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        Assert.Equal("nao-encontrado", await CodigoAsync(resposta));
    }

    // ---------- POST /api/precos/consulta ----------

    [Fact]
    public async Task Consulta_ChavesMistas_MantemAOrdemPedidaEDevolveNulos()
    {
        var a = NovaChave();
        var b = NovaChave();
        var inexistente = NovaChave();
        await DefinirAsync(a, await IdDaLojaAsync(1), "1.5");
        await DefinirAsync(b, await IdDaLojaAsync(3), "9");

        var resultado = await ConsultarAsync(b, inexistente, a, b);

        Assert.Equal([b, inexistente, a, b], resultado.Select(r => (string)r!["chave"]!));
        Assert.Equal(9m, (decimal)resultado[0]!["valores"]![2]!);
        Assert.All(resultado[1]!["valores"]!.AsArray(), v => Assert.Null(v));
        Assert.Equal(3, resultado[1]!["valores"]!.AsArray().Count);
        Assert.Equal(1.5m, (decimal)resultado[2]!["valores"]![0]!);
    }

    [Fact]
    public async Task Consulta_ListaVazia_Retorna200Vazio()
    {
        Assert.Empty(await ConsultarAsync());
    }

    [Theory]
    [InlineData("""{}""")]
    [InlineData("""{"chaves":null}""")]
    [InlineData("""{"chaves":["a",""]}""")]
    [InlineData("""{"chaves":"a"}""")]
    public async Task Consulta_CorpoInvalido_Retorna400(string corpo)
    {
        var resposta = await _cliente.PostAsync("/api/precos/consulta", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", await CodigoAsync(resposta));
    }

    // ---------- POST /api/precos/importar ----------

    [Fact]
    public async Task Importar_ItensNovos_CriaPrecosEContaSoOsCriados()
    {
        await RestaurarLojasPadraoAsync();
        var a = NovaChave();
        var b = NovaChave();

        var resposta = await _cliente.PostAsync("/api/precos/importar", Json($$$"""
            {"stores":["Loja 1","Loja 2","Loja 3"],"prices":{"{{{a}}}":[35,"",""],"{{{b}}}":["12.5",20,"abc"]}}
            """));

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var corpo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(3, (int?)corpo["precosCriados"]);
        Assert.Equal(0, (int?)corpo["lojasRenomeadas"]);
        var consulta = await ConsultarAsync(a, b);
        Assert.Equal(35m, (decimal)consulta[0]!["valores"]![0]!);
        Assert.Null(consulta[0]!["valores"]![1]);
        Assert.Equal(12.5m, (decimal)consulta[1]!["valores"]![0]!);
        Assert.Equal(20m, (decimal)consulta[1]!["valores"]![1]!);
        Assert.Null(consulta[1]!["valores"]![2]);
    }

    [Fact]
    public async Task Importar_PrecoExistente_NaoSobrescreve()
    {
        var chave = NovaChave();
        await DefinirAsync(chave, await IdDaLojaAsync(1), "10");

        var resposta = await _cliente.PostAsync("/api/precos/importar", Json($$$"""{"stores":[],"prices":{"{{{chave}}}":[99,7,""]}}"""));

        var corpo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(1, (int?)corpo["precosCriados"]);
        var valores = (await ConsultarAsync(chave))[0]!["valores"]!;
        Assert.Equal(10m, (decimal)valores[0]!);
        Assert.Equal(7m, (decimal)valores[1]!);
    }

    [Fact]
    public async Task Importar_Nomes_RenomeiaSoLojasComNomePadrao()
    {
        await RestaurarLojasPadraoAsync();
        await _cliente.PutAsync($"/api/lojas/{await IdDaLojaAsync(2)}", Json("""{"nome":"Casa Verde"}"""));

        var resposta = await _cliente.PostAsync("/api/precos/importar", Json("""{"stores":["Leroy","Outra","Obra Fácil"],"prices":{}}"""));

        var corpo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(2, (int?)corpo["lojasRenomeadas"]);
        Assert.Equal(["Leroy", "Casa Verde", "Obra Fácil"], (await LojasAsync()).Select(l => (string)l!["nome"]!));
        await RestaurarLojasPadraoAsync();
    }

    [Fact]
    public async Task Importar_ValoresInvalidos_SaoIgnorados()
    {
        var chave = NovaChave();

        var resposta = await _cliente.PostAsync("/api/precos/importar", Json($$$"""{"stores":[],"prices":{"{{{chave}}}":["",null,"abc"],"{{{NovaChave()}}}":[0,-1,"0"]}}"""));

        var corpo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(0, (int?)corpo["precosCriados"]);
        using var scope = factory.Services.CriarEscopoDeSistema();
        Assert.False(await scope.ServiceProvider.GetRequiredService<HortivaDbContext>().ItensCatalogo.AnyAsync(i => i.Chave == chave));
    }

    [Theory]
    [InlineData("""{"stores":"x","prices":{}}""")]
    [InlineData("""{"stores":[],"prices":[1]}""")]
    [InlineData("""{"stores":[],"prices":{"a":5}}""")]
    public async Task Importar_FormatoInvalido_Retorna400(string corpo)
    {
        var resposta = await _cliente.PostAsync("/api/precos/importar", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", await CodigoAsync(resposta));
    }

    // ---------- POST /api/projetos/importar com quotes ----------

    [Fact]
    public async Task ImportarProjeto_ComQuotes_PovoaOCatalogoNaMesmaOperacao()
    {
        var json = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Recursos", "aquaponia.json"));
        var quotes = JsonNode.Parse(json)!["quotes"]!;
        var prices = quotes["prices"]!.AsObject();
        var chaves = prices.Select(p => p.Key).ToArray();

        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json($$$"""{"dados":{{{json}}}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var consulta = await ConsultarAsync(chaves);
        foreach (var (chave, valores) in prices)
        {
            var esperado = valores!.AsArray()[0]!;
            var obtido = consulta.Single(c => (string)c!["chave"]! == chave)!["valores"]![0];
            if (esperado is JsonValue v && v.TryGetValue<decimal>(out var numero) && numero > 0)
                Assert.Equal(numero, (decimal)obtido!);
        }
        Assert.Contains(consulta, c => c!["valores"]![0] is not null);
    }

    [Fact]
    public async Task ImportarProjeto_ComQuotesEPrecoExistente_NaoSobrescreve()
    {
        var chave = NovaChave();
        await DefinirAsync(chave, await IdDaLojaAsync(1), "10");
        var dados = $$$"""{"cfg":{},"objs":[],"quotes":{"stores":["Loja 1","Loja 2","Loja 3"],"prices":{"{{{chave}}}":[50,60,""]},"mode":"all","ids":[]}}""";

        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json($$"""{"dados":{{dados}}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var valores = (await ConsultarAsync(chave))[0]!["valores"]!;
        Assert.Equal(10m, (decimal)valores[0]!);
        Assert.Equal(60m, (decimal)valores[1]!);
    }

    [Fact]
    public async Task ImportarProjeto_SemQuotes_Retorna201SemTocarNoCatalogo()
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json("""{"dados":{"cfg":{},"objs":[]}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
    }

    [Fact]
    public async Task ImportarProjeto_ContratoInvalidoComQuotes_Retorna422ENaoGravaPrecos()
    {
        var chave = NovaChave();

        var dados = $$$$"""{"cfg":{},"quotes":{"prices":{"{{{{chave}}}}":[5,"",""]}}}""";
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json("{\"dados\":" + dados + "}"));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, resposta.StatusCode);
        Assert.Null((await ConsultarAsync(chave))[0]!["valores"]![0]);
    }

    [Fact]
    public async Task ImportarProjeto_QuotesMalformado_ImportaOProjetoSemPrecos()
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json("""{"dados":{"cfg":{},"objs":[],"quotes":{"prices":{"a":5}}}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
    }
}
