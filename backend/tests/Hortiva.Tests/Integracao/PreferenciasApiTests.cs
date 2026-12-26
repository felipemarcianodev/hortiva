using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class PreferenciasApiTests(HortivaApiFactory factory)
{
    private const string Rota = "/api/preferencias";

    // Uma pessoa nova por cliente: a escolha de um teste não aparece no outro.
    private HttpClient NovaPessoa() => factory.ClienteCom(HortivaApiFactory.CriarToken(Guid.NewGuid().ToString(), []));

    private static async Task<int> PaletaAsync(HttpClient cliente) => (int)(await cliente.GetFromJsonAsync<JsonNode>(Rota))!["paleta"]!;

    [Fact]
    public async Task Get_SemEscolha_RetornaSalvia() => Assert.Equal(1, await PaletaAsync(NovaPessoa()));

    [Fact]
    public async Task Put_Brisa_GravaSoParaQuemEscolheuEPodeVoltar()
    {
        var (ana, bia) = (NovaPessoa(), NovaPessoa());

        var resposta = await ana.PutAsJsonAsync(Rota, new { paleta = 2 });

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.Equal(2, await PaletaAsync(ana));
        Assert.Equal(1, await PaletaAsync(bia));

        await ana.PutAsJsonAsync(Rota, new { paleta = 1 });
        Assert.Equal(1, await PaletaAsync(ana));
    }

    [Fact]
    public async Task Put_PrimeiraEscolhaEmVariosAparelhosAoMesmoTempo_TodosRecebem200()
    {
        var pessoa = NovaPessoa();

        var respostas = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => pessoa.PutAsJsonAsync(Rota, new { paleta = 2 })));

        Assert.All(respostas, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(2, await PaletaAsync(pessoa));
    }

    [Theory]
    [InlineData("""{"paleta":3}""")]
    [InlineData("""{"paleta":0}""")]
    [InlineData("{}")]
    [InlineData("null")]
    public async Task Put_PaletaInvalida_Retorna400SemMudarAEscolha(string corpo)
    {
        var pessoa = NovaPessoa();
        await pessoa.PutAsJsonAsync(Rota, new { paleta = 2 });

        var resposta = await pessoa.PutAsync(Rota, new StringContent(corpo, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
        Assert.Equal(2, await PaletaAsync(pessoa));
    }
}
