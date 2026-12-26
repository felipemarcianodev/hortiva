using Hortiva.Application.Common;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class CadernoApiTests(HortivaApiFactory factory)
{
    private readonly HttpClient _cliente = factory.CreateClient();

    private async Task<Guid> CriarIdeiaAsync(string nome = "Horta da varanda")
    {
        var resposta = await _cliente.PostAsJsonAsync("/api/projetos/ideias", new { nome });
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await LerAsync(resposta))["id"]!.GetValue<Guid>();
    }

    private static async Task<JsonNode> LerAsync(HttpResponseMessage r) => (await r.Content.ReadFromJsonAsync<JsonNode>())!;

    private static string Url(Guid id, string resto = "") => $"/api/projetos/{id}/caderno{resto}";

    private async Task<JsonNode> OkAsync(Task<HttpResponseMessage> chamada)
    {
        var resposta = await chamada;
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        return await LerAsync(resposta);
    }

    private static async Task ErroAsync(Task<HttpResponseMessage> chamada, HttpStatusCode status, string codigo)
    {
        var resposta = await chamada;
        Assert.Equal(status, resposta.StatusCode);
        Assert.Equal(codigo, (string?)(await LerAsync(resposta))["codigo"]);
    }

    private Task<HttpResponseMessage> DesfazerAsync(Guid id, JsonNode registro) =>
        _cliente.PostAsync(Url(id, $"/registros/{(string)registro["id"]!}/desfazer"), null);

    [Fact]
    public async Task CriarIdeia_SoComNome_NasceSemPecasENaSituacaoIdeia()
    {
        var id = await CriarIdeiaAsync();

        var projeto = await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{id}");
        var caderno = await _cliente.GetFromJsonAsync<JsonNode>(Url(id));

        Assert.Empty(projeto!["dados"]!["objs"]!.AsArray());
        Assert.Equal((int)EnumSituacaoProjeto.Ideia, (int?)caderno!["situacao"]);
        Assert.Empty(caderno["registros"]!.AsArray());
    }

    [Fact]
    public Task CriarIdeia_SemNome_Retorna400() =>
        ErroAsync(_cliente.PostAsJsonAsync("/api/projetos/ideias", new { nome = " " }), HttpStatusCode.BadRequest, "validacao");

    [Fact]
    public async Task Post_ProjetoComMontagem_NasceAtivo()
    {
        var resposta = await _cliente.PostAsJsonAsync("/api/projetos", new { nome = "Estufa", dados = new { cfg = new { }, objs = Array.Empty<object>() } });
        var id = (await LerAsync(resposta))["id"]!.GetValue<Guid>();

        Assert.Equal((int)EnumSituacaoProjeto.Ativo, (int?)(await _cliente.GetFromJsonAsync<JsonNode>(Url(id)))!["situacao"]);
    }

    [Fact]
    public async Task Acrescentar_OsTresTipos_DesfazMarcandoSemApagar()
    {
        var id = await CriarIdeiaAsync();
        await OkAsync(_cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 1, texto = "Bate sol de manhã" }));
        await OkAsync(_cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 2, texto = "Usar pallet", motivo = "Sai de graça" }));
        var caderno = await OkAsync(_cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 3, url = "https://exemplo.com/a", texto = "Referência" }));

        var registros = caderno["registros"]!.AsArray();
        Assert.Equal([3, 2, 1], registros.Select(r => (int)r!["tipo"]!));
        Assert.All(registros, r => Assert.Equal((int)EnumOrigemRegistro.Tela, (int?)r!["origem"]));

        foreach (var registro in registros) await OkAsync(DesfazerAsync(id, registro!));

        var depois = (await _cliente.GetFromJsonAsync<JsonNode>(Url(id)))!["registros"]!.AsArray();
        Assert.Equal(3, depois.Count);
        Assert.All(depois, r => Assert.NotNull(r!["desfeitoEm"]));
        await ErroAsync(DesfazerAsync(id, registros[0]!), HttpStatusCode.Conflict, "operacao-recusada");
    }

    [Fact]
    public async Task Desfazer_MudancaDeSituacao_SoAMaisNovaEVoltaUmaPorVez()
    {
        var id = await CriarIdeiaAsync();
        await OkAsync(_cliente.PutAsJsonAsync(Url(id, "/situacao"), new { situacao = 2 }));
        var registros = (await OkAsync(_cliente.PutAsJsonAsync(Url(id, "/situacao"), new { situacao = 3 })))["registros"]!.AsArray();

        await ErroAsync(DesfazerAsync(id, registros[1]!), HttpStatusCode.Conflict, "operacao-recusada");
        Assert.Equal(2, (int?)(await OkAsync(DesfazerAsync(id, registros[0]!)))["situacao"]);
        Assert.Equal(1, (int?)(await OkAsync(DesfazerAsync(id, registros[1]!)))["situacao"]);
    }

    [Fact]
    public async Task ProximoPasso_DefinirEDesfazer_ApareceNaListaDeProjetos()
    {
        var id = await CriarIdeiaAsync();
        var caderno = await OkAsync(_cliente.PutAsJsonAsync(Url(id, "/proximo-passo"), new { texto = "Medir a varanda", data = "2027-01-10" }));

        var naLista = (await _cliente.GetFromJsonAsync<JsonArray>("/api/projetos"))!.Single(p => p!["id"]!.GetValue<Guid>() == id)!;
        Assert.Equal(1, (int?)naLista["situacao"]);
        Assert.Equal("Medir a varanda", (string?)naLista["proximoPasso"]!["texto"]);
        Assert.Equal("2027-01-10", (string?)naLista["proximoPasso"]!["data"]);

        Assert.Null((await OkAsync(DesfazerAsync(id, caderno["registros"]![0]!)))["proximoPasso"]);
    }

    [Theory]
    [InlineData("""{"tipo":4,"texto":"x"}""")]
    [InlineData("""{"texto":"x"}""")]
    [InlineData("""{"tipo":2,"texto":"x"}""")]
    [InlineData("""{"tipo":3,"url":"javascript:alert(1)"}""")]
    [InlineData("""{"tipo":1,"texto":"a\u0000b"}""")]
    public async Task Acrescentar_EntradaInvalida_Retorna400ENaoGrava(string corpo)
    {
        var id = await CriarIdeiaAsync();

        await ErroAsync(_cliente.PostAsync(Url(id, "/registros"), new StringContent(corpo, System.Text.Encoding.UTF8, "application/json")),
            HttpStatusCode.BadRequest, "validacao");

        Assert.Empty((await _cliente.GetFromJsonAsync<JsonNode>(Url(id)))!["registros"]!.AsArray());
    }

    [Fact]
    public async Task Caderno_GravacoesNele_NaoAvancamAVersaoDaMontagem()
    {
        var id = await CriarIdeiaAsync();
        await OkAsync(_cliente.PutAsJsonAsync(Url(id, "/situacao"), new { situacao = 2 }));
        await OkAsync(_cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 1, texto = "x" }));

        Assert.Equal(1, (int?)(await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{id}"))!["versao"]);
    }

    [Fact]
    public async Task Acrescentar_DezAoMesmoTempo_GravaTodos()
    {
        var id = await CriarIdeiaAsync();

        var respostas = await Task.WhenAll(Enumerable.Range(0, 10)
            .Select(i => _cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 1, texto = $"Nota {i}" })));

        Assert.All(respostas, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(10, (await _cliente.GetFromJsonAsync<JsonNode>(Url(id)))!["registros"]!.AsArray().Count);
    }

    [Fact]
    public async Task SalvarAsync_DoisContextosNoMesmoCaderno_SegundoRecebeConflito()
    {
        var id = await CriarIdeiaAsync();
        using var a = factory.Services.CriarEscopoDeSistema();
        using var b = factory.Services.CriarEscopoDeSistema();
        var cadernoA = (await a.ServiceProvider.GetRequiredService<ICadernoRepositorio>().ObterAsync(id))!;
        var cadernoB = (await b.ServiceProvider.GetRequiredService<ICadernoRepositorio>().ObterAsync(id))!;
        cadernoA.MudarSituacao(EnumSituacaoProjeto.Ativo, OrigemDoRegistro.Tela, DateTime.UtcNow);
        cadernoB.MudarSituacao(EnumSituacaoProjeto.Parado, OrigemDoRegistro.Tela, DateTime.UtcNow);

        await a.ServiceProvider.GetRequiredService<IUnidadeDeTrabalho>().SalvarAsync();

        await Assert.ThrowsAsync<ConflitoDoCadernoException>(() => b.ServiceProvider.GetRequiredService<IUnidadeDeTrabalho>().SalvarAsync());
    }

    [Fact]
    public async Task Excluir_Projeto_LevaOCadernoEOsRegistros()
    {
        var id = await CriarIdeiaAsync();
        await OkAsync(_cliente.PostAsJsonAsync(Url(id, "/registros"), new { tipo = 1, texto = "x" }));

        Assert.Equal(HttpStatusCode.NoContent, (await _cliente.DeleteAsync($"/api/projetos/{id}")).StatusCode);

        await ErroAsync(_cliente.GetAsync(Url(id)), HttpStatusCode.NotFound, "nao-encontrado");
        using var escopo = factory.Services.CriarEscopoDeSistema();
        var contexto = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();
        Assert.False(await contexto.Cadernos.AnyAsync(c => c.ProjetoId == id));
        Assert.False(await contexto.RegistrosDoCaderno.AnyAsync(r => r.ProjetoId == id));
    }

    [Fact]
    public async Task Migration_ProjetoAnteriorAoCaderno_GanhaCadernoAtivoSemPerderDados()
    {
        // Banco próprio no mesmo PostgreSQL: para na migration anterior, grava um projeto e só então sobe a do caderno.
        using var escopo = factory.Services.CriarEscopoDeSistema();
        var principal = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();
        var conexao = new NpgsqlConnectionStringBuilder(factory.Conexao) { Database = "migracao_" + Guid.NewGuid().ToString("N") }.ConnectionString;
        await using var contexto = new HortivaDbContext(new DbContextOptionsBuilder<HortivaDbContext>(
            principal.GetService<IDbContextOptions>() as DbContextOptions<HortivaDbContext> ?? throw new InvalidOperationException())
            .UseNpgsql(conexao).Options, escopo.ServiceProvider.GetRequiredService<UsuarioAtual>());
        var migrador = contexto.GetService<IMigrator>();
        await migrador.MigrateAsync("Catalogo");
        var id = Guid.NewGuid();
        await contexto.Database.ExecuteSqlAsync(
            $"INSERT INTO projetos (id, nome, dados, versao, criado_em, atualizado_em) VALUES ({id}, 'Antigo', '{{\"objs\":[],\"cfg\":{{}}}}'::jsonb, 3, now(), now())");

        await migrador.MigrateAsync();

        Assert.Equal(EnumSituacaoProjeto.Ativo, (await contexto.Cadernos.SingleAsync(c => c.ProjetoId == id)).Situacao);
        var projeto = await contexto.Projetos.SingleAsync(p => p.Id == id);
        Assert.Equal(3, projeto.Versao);
        Assert.Equal(HortivaApiFactory.IdDoDono, projeto.DonoId);
        await contexto.Database.EnsureDeletedAsync();
    }
}
