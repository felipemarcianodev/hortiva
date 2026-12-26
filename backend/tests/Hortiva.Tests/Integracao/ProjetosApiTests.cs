using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class ProjetosApiTests(HortivaApiFactory factory)
{
    private readonly HttpClient _cliente = factory.CreateClient();

    private const string DadosBase = """{"cfg":{"rw":300},"seq":1,"objs":[{"id":"o1","type":"tambor","campoDesconhecido":{"a":[1,2.5,null]}}],"quotes":{},"futuro":"x"}""";

    private static StringContent Json(string json) => new(json, Encoding.UTF8, "application/json");

    private static string Corpo(string nome, string dados, int? versao = null) =>
        versao is null
            ? $$"""{"nome":{{JsonSerializer.Serialize(nome)}},"dados":{{dados}}}"""
            : $$"""{"nome":{{JsonSerializer.Serialize(nome)}},"dados":{{dados}},"versao":{{versao}}}""";

    private async Task<JsonNode> CriarAsync(string nome = "Estufa", string dados = DadosBase)
    {
        var resposta = await _cliente.PostAsync("/api/projetos", Json(Corpo(nome, dados)));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    private static Guid Id(JsonNode n) => n["id"]!.GetValue<Guid>();

    private async Task<JsonArray> VersoesAsync(Guid id) =>
        (await (await _cliente.GetAsync($"/api/projetos/{id}/versoes")).Content.ReadFromJsonAsync<JsonArray>())!;

    private async Task<int> ContarVersoesNoBancoAsync(Guid id)
    {
        using var scope = factory.Services.CriarEscopoDeSistema();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();
        return await contexto.ProjetoVersoes.CountAsync(v => v.ProjetoId == id);
    }

    // ---------- POST /api/projetos ----------

    [Fact]
    public async Task Post_DadosValidos_Retorna201NaVersaoUmComLocation()
    {
        var resposta = await _cliente.PostAsync("/api/projetos", Json(Corpo("  Estufa  ", DadosBase)));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var projeto = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("Estufa", (string?)projeto["nome"]);
        Assert.Equal(1, (int?)projeto["versao"]);
        Assert.NotNull(resposta.Headers.Location);
        Assert.EndsWith($"/api/projetos/{Id(projeto)}", resposta.Headers.Location!.AbsolutePath);
        Assert.NotNull(projeto["criadoEm"]);
        Assert.NotNull(projeto["atualizadoEm"]);
        Assert.EndsWith("Z", (string)projeto["criadoEm"]!);
    }

    [Fact]
    public async Task Post_DadosValidos_GravaInstantaneoDaVersaoUm()
    {
        var projeto = await CriarAsync();

        var versoes = await VersoesAsync(Id(projeto));

        var unica = Assert.Single(versoes);
        Assert.Equal(1, (int?)unica!["versao"]);
    }

    [Fact]
    public async Task Post_DadosComCamposDesconhecidos_DevolveObjetoIdenticoAoEnviado()
    {
        var projeto = await CriarAsync();

        var aberto = await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{Id(projeto)}");

        Assert.IsType<JsonObject>(aberto!["dados"]);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(DadosBase), aberto["dados"]));
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(DadosBase), projeto["dados"]));
    }

    [Theory]
    [InlineData("""{"dados":{}}""")]
    [InlineData("""{"nome":"","dados":{}}""")]
    [InlineData("""{"nome":"   ","dados":{}}""")]
    [InlineData("""{"nome":"x"}""")]
    [InlineData("""{"nome":"x","dados":null}""")]
    [InlineData("""{"nome":"x","dados":[]}""")]
    [InlineData("""{"nome":"x","dados":"texto"}""")]
    [InlineData("""{"nome":7,"dados":{}}""")]
    [InlineData("não é json")]
    [InlineData("null")]
    public async Task Post_CorpoInvalido_Retorna400Validacao(string corpo)
    {
        var resposta = await _cliente.PostAsync("/api/projetos", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("validacao", (string?)erro["codigo"]);
        Assert.False(string.IsNullOrWhiteSpace((string?)erro["mensagem"]));
    }

    [Fact]
    public async Task Post_NomeComMaisDe200Caracteres_Retorna400()
    {
        var resposta = await _cliente.PostAsync("/api/projetos", Json(Corpo(new string('a', 201), "{}")));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Fact]
    public async Task Post_NomeComExatamente200Caracteres_Retorna201()
    {
        var resposta = await _cliente.PostAsync("/api/projetos", Json(Corpo(new string('a', 200), "{}")));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
    }

    [Fact]
    public async Task Post_CorpoAcimaDe5MB_Retorna413()
    {
        var enorme = Corpo("Grande", $$"""{"lixo":"{{new string('x', 5 * 1024 * 1024)}}"}""");

        var resposta = await _cliente.PostAsync("/api/projetos", Json(enorme));

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, resposta.StatusCode);
    }

    [Fact]
    public async Task Post_CorpoPerto5MBMasDentroDoLimite_Retorna201()
    {
        var grande = Corpo("Quase", $$"""{"lixo":"{{new string('x', 4 * 1024 * 1024)}}"}""");

        var resposta = await _cliente.PostAsync("/api/projetos", Json(grande));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
    }

    // ---------- GET /api/projetos ----------

    [Fact]
    public async Task Get_Lista_OrdenaPorAtualizadoEmDecrescente()
    {
        var a = await CriarAsync("Lista A");
        await Task.Delay(20);
        var b = await CriarAsync("Lista B");
        await Task.Delay(20);
        // Salvar o A o torna o mais recente.
        var salvo = await _cliente.PutAsync($"/api/projetos/{Id(a)}", Json(Corpo("Lista A", DadosBase, 1)));
        Assert.Equal(HttpStatusCode.OK, salvo.StatusCode);

        var lista = (await _cliente.GetFromJsonAsync<JsonArray>("/api/projetos"))!;

        var ids = lista.Select(i => i!["id"]!.GetValue<Guid>()).ToList();
        Assert.True(ids.IndexOf(Id(a)) < ids.IndexOf(Id(b)));
        var datas = lista.Select(i => i!["atualizadoEm"]!.GetValue<DateTime>()).ToList();
        Assert.Equal(datas.OrderByDescending(d => d), datas);
        var resumo = lista.First(i => i!["id"]!.GetValue<Guid>() == Id(a))!.AsObject();
        Assert.Equal(["atualizadoEm", "id", "nome", "situacao", "versao"], resumo.Select(p => p.Key).Order());
        Assert.Equal(2, (int?)resumo["versao"]);
    }

    // ---------- GET /api/projetos/{id} ----------

    [Fact]
    public async Task GetPorId_Existente_Retorna200ComProjetoCompleto()
    {
        var projeto = await CriarAsync("Aberto");

        var resposta = await _cliente.GetAsync($"/api/projetos/{Id(projeto)}");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var aberto = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("Aberto", (string?)aberto["nome"]);
        Assert.Equal(["atualizadoEm", "criadoEm", "dados", "id", "nome", "versao"], aberto.AsObject().Select(p => p.Key).Order());
    }

    [Fact]
    public async Task GetPorId_Inexistente_Retorna404NaoEncontrado()
    {
        var resposta = await _cliente.GetAsync($"/api/projetos/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("nao-encontrado", (string?)erro["codigo"]);
        Assert.Null(erro["versaoAtual"]);
    }

    // ---------- PUT /api/projetos/{id} ----------

    [Fact]
    public async Task Put_VersaoAtual_Retorna200ComVersaoMaisUmEGravaInstantaneo()
    {
        var projeto = await CriarAsync("Antes");
        var novosDados = """{"cfg":{"rw":999},"objs":[],"seq":2}""";

        var resposta = await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("Depois", novosDados, 1)));

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var salvo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(2, (int?)salvo["versao"]);
        Assert.Equal("Depois", (string?)salvo["nome"]);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(novosDados), salvo["dados"]));
        var versoes = await VersoesAsync(Id(projeto));
        Assert.Equal([2, 1], versoes.Select(v => v!["versao"]!.GetValue<int>()));
    }

    [Fact]
    public async Task Put_VersaoVelha_Retorna409ComVersaoAtualESemGravarNada()
    {
        var projeto = await CriarAsync("Original");
        await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("Original", DadosBase, 1)));

        var resposta = await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("Intruso", """{"cfg":{},"objs":[]}""", 1)));

        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("conflito-de-versao", (string?)erro["codigo"]);
        Assert.Equal(2, (int?)erro["versaoAtual"]);
        Assert.False(string.IsNullOrWhiteSpace((string?)erro["mensagem"]));

        var aberto = (await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{Id(projeto)}"))!;
        Assert.Equal("Original", (string?)aberto["nome"]);
        Assert.Equal(2, (int?)aberto["versao"]);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(DadosBase), aberto["dados"]));
        Assert.Equal(2, await ContarVersoesNoBancoAsync(Id(projeto)));
    }

    [Fact]
    public async Task Put_VersaoFutura_Retorna409()
    {
        var projeto = await CriarAsync();

        var resposta = await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("x", "{}", 9)));

        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
    }

    [Fact]
    public async Task Put_SalvamentosSimultaneosNaMesmaVersao_SoUmVenceOsDemaisRecebem409()
    {
        var projeto = await CriarAsync("Corrida");

        var respostas = await Task.WhenAll(Enumerable.Range(0, 6).Select(i =>
            _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo($"Corrida {i}", """{"cfg":{},"objs":[]}""", 1)))));

        Assert.Equal(1, respostas.Count(r => r.StatusCode == HttpStatusCode.OK));
        Assert.Equal(5, respostas.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        Assert.Equal(2, await ContarVersoesNoBancoAsync(Id(projeto)));
    }

    [Fact]
    public async Task Put_ProjetoInexistente_Retorna404()
    {
        var resposta = await _cliente.PutAsync($"/api/projetos/{Guid.NewGuid()}", Json(Corpo("x", "{}", 1)));

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        Assert.Equal("nao-encontrado", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    [Theory]
    [InlineData("""{"nome":"x","dados":{}}""")]
    [InlineData("""{"nome":"","dados":{},"versao":1}""")]
    [InlineData("""{"nome":"x","dados":[],"versao":1}""")]
    [InlineData("""{"nome":"x","dados":{},"versao":"um"}""")]
    public async Task Put_CorpoInvalido_Retorna400Validacao(string corpo)
    {
        var projeto = await CriarAsync();

        var resposta = await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    // ---------- POST /api/projetos/importar ----------

    [Fact]
    public async Task Importar_JsonRealDoPrototipo_Retorna201ComDadosIdenticosEVersaoUm()
    {
        var json = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "Recursos", "aquaponia.json"));

        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json($$$"""{"dados":{{{json}}}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var projeto = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("Projeto importado", (string?)projeto["nome"]);
        Assert.Equal(1, (int?)projeto["versao"]);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(json), projeto["dados"]));
        Assert.NotNull(resposta.Headers.Location);
        Assert.Single(await VersoesAsync(Id(projeto)));

        var aberto = (await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{Id(projeto)}"))!;
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(json), aberto["dados"]));
    }

    [Fact]
    public async Task Importar_ComNome_UsaONomeInformado()
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json("""{"nome":"Da varanda","dados":{"cfg":{},"objs":[]}}"""));

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        Assert.Equal("Da varanda", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["nome"]);
    }

    [Fact]
    public async Task Importar_NomeEmBranco_UsaNomePadrao()
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json("""{"nome":"  ","dados":{"cfg":{},"objs":[]}}"""));

        Assert.Equal("Projeto importado", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["nome"]);
    }

    [Theory]
    [InlineData("""{"dados":[]}""")]
    [InlineData("""{"dados":"texto"}""")]
    [InlineData("""{"dados":null}""")]
    [InlineData("""{"dados":{"cfg":{},"objs":{}}}""")]
    [InlineData("""{"dados":{"cfg":{}}}""")]
    [InlineData("""{"dados":{"cfg":[],"objs":[]}}""")]
    [InlineData("""{"dados":{"objs":[]}}""")]
    public async Task Importar_ContratoInvalido_Retorna422ContratoInvalido(string corpo)
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json(corpo));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("contrato-invalido", (string?)erro["codigo"]);
    }

    [Theory]
    [InlineData("""{"nome":"x"}""")]
    [InlineData("não é json")]
    public async Task Importar_SemDadosOuCorpoMalformado_Retorna400(string corpo)
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("validacao", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    [Fact]
    public async Task Importar_NomeComMaisDe200Caracteres_Retorna400()
    {
        var resposta = await _cliente.PostAsync("/api/projetos/importar",
            Json($$$"""{"nome":"{{{new string('a', 201)}}}","dados":{"cfg":{},"objs":[]}}"""));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Fact]
    public async Task Importar_CorpoAcimaDe5MB_Retorna413()
    {
        var enorme = $$$"""{"dados":{"cfg":{},"objs":[],"lixo":"{{{new string('x', 5 * 1024 * 1024)}}}"}}""";

        var resposta = await _cliente.PostAsync("/api/projetos/importar", Json(enorme));

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, resposta.StatusCode);
    }

    // ---------- DELETE /api/projetos/{id} ----------

    [Fact]
    public async Task Delete_ProjetoExistente_Retorna204ERemoveProjetoEVersoes()
    {
        var id = Id(await CriarAsync("Para excluir"));
        Assert.Equal(1, await ContarVersoesNoBancoAsync(id));

        var resposta = await _cliente.DeleteAsync($"/api/projetos/{id}");

        Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _cliente.GetAsync($"/api/projetos/{id}")).StatusCode);
        Assert.Equal(0, await ContarVersoesNoBancoAsync(id));
        var lista = (await _cliente.GetFromJsonAsync<JsonArray>("/api/projetos"))!;
        Assert.DoesNotContain(lista, p => Id(p!) == id);
    }

    [Fact]
    public async Task Delete_ProjetoInexistente_Retorna404NaoEncontrado()
    {
        var resposta = await _cliente.DeleteAsync($"/api/projetos/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("nao-encontrado", (string?)erro["codigo"]);
    }

    // ---------- GET /api/projetos/{id}/versoes ----------

    [Fact]
    public async Task GetVersoes_ProjetoSalvoVariasVezes_OrdenaPorVersaoDecrescente()
    {
        var projeto = await CriarAsync();
        await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("x", DadosBase, 1)));
        await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("x", DadosBase, 2)));

        var resposta = await _cliente.GetAsync($"/api/projetos/{Id(projeto)}/versoes");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var versoes = (await resposta.Content.ReadFromJsonAsync<JsonArray>())!;
        Assert.Equal([3, 2, 1], versoes.Select(v => v!["versao"]!.GetValue<int>()));
        Assert.Equal(["criadoEm", "id", "versao"], versoes[0]!.AsObject().Select(p => p.Key).Order());
    }

    [Fact]
    public async Task GetVersoes_ProjetoInexistente_Retorna404()
    {
        var resposta = await _cliente.GetAsync($"/api/projetos/{Guid.NewGuid()}/versoes");

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
        Assert.Equal("nao-encontrado", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    // ---------- POST /api/projetos/{id}/versoes/{versaoId}/restaurar ----------

    [Fact]
    public async Task Restaurar_VersaoAntiga_GeraNovaVersaoComOsDadosAntigos()
    {
        var projeto = await CriarAsync("Restaurável");
        var dadosNovos = """{"cfg":{"rw":1},"objs":[],"seq":5}""";
        await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("Restaurável", dadosNovos, 1)));
        var versoes = await VersoesAsync(Id(projeto));
        var idDaUm = versoes.Single(v => (int?)v!["versao"] == 1)!["id"]!.GetValue<Guid>();

        var resposta = await _cliente.PostAsync($"/api/projetos/{Id(projeto)}/versoes/{idDaUm}/restaurar", Json("""{"versao":2}"""));

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var restaurado = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(3, (int?)restaurado["versao"]);
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(DadosBase), restaurado["dados"]));
        var depois = await VersoesAsync(Id(projeto));
        Assert.Equal([3, 2, 1], depois.Select(v => v!["versao"]!.GetValue<int>()));
        var aberto = (await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{Id(projeto)}"))!;
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(DadosBase), aberto["dados"]));
    }

    [Fact]
    public async Task Restaurar_VersaoAtualDoClienteDesatualizada_Retorna409SemGravarNada()
    {
        var projeto = await CriarAsync();
        await _cliente.PutAsync($"/api/projetos/{Id(projeto)}", Json(Corpo("x", """{"cfg":{},"objs":[]}""", 1)));
        var idDaUm = (await VersoesAsync(Id(projeto))).Single(v => (int?)v!["versao"] == 1)!["id"]!.GetValue<Guid>();

        var resposta = await _cliente.PostAsync($"/api/projetos/{Id(projeto)}/versoes/{idDaUm}/restaurar", Json("""{"versao":1}"""));

        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
        var erro = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("conflito-de-versao", (string?)erro["codigo"]);
        Assert.Equal(2, (int?)erro["versaoAtual"]);
        Assert.Equal(2, await ContarVersoesNoBancoAsync(Id(projeto)));
    }

    [Fact]
    public async Task Restaurar_VersaoInexistente_Retorna404()
    {
        var projeto = await CriarAsync();

        var resposta = await _cliente.PostAsync($"/api/projetos/{Id(projeto)}/versoes/{Guid.NewGuid()}/restaurar", Json("""{"versao":1}"""));

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
    }

    [Fact]
    public async Task Restaurar_VersaoDeOutroProjeto_Retorna404()
    {
        var a = await CriarAsync("A");
        var b = await CriarAsync("B");
        var versaoDeB = (await VersoesAsync(Id(b)))[0]!["id"]!.GetValue<Guid>();

        var resposta = await _cliente.PostAsync($"/api/projetos/{Id(a)}/versoes/{versaoDeB}/restaurar", Json("""{"versao":1}"""));

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
    }

    [Fact]
    public async Task Restaurar_ProjetoInexistente_Retorna404()
    {
        var resposta = await _cliente.PostAsync($"/api/projetos/{Guid.NewGuid()}/versoes/{Guid.NewGuid()}/restaurar", Json("""{"versao":1}"""));

        Assert.Equal(HttpStatusCode.NotFound, resposta.StatusCode);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"versao":"x"}""")]
    public async Task Restaurar_SemVersao_Retorna400(string corpo)
    {
        var projeto = await CriarAsync();
        var idDaUm = (await VersoesAsync(Id(projeto)))[0]!["id"]!.GetValue<Guid>();

        var resposta = await _cliente.PostAsync($"/api/projetos/{Id(projeto)}/versoes/{idDaUm}/restaurar", Json(corpo));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    // ---------- Banco ----------

    [Fact]
    public async Task Migrations_AoIniciar_CriamIndiceUnicoDeProjetoEVersaoEFkComCascade()
    {
        using var scope = factory.Services.CriarEscopoDeSistema();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();

        var indice = await contexto.Database
            .SqlQuery<string>($"SELECT indexdef AS \"Value\" FROM pg_indexes WHERE tablename = 'projeto_versoes' AND indexname = 'ix_projeto_versoes_projeto_id_versao'")
            .SingleAsync();
        var cascade = await contexto.Database
            .SqlQuery<string>($"SELECT delete_rule AS \"Value\" FROM information_schema.referential_constraints WHERE constraint_name = 'fk_projeto_versoes_projetos_projeto_id'")
            .SingleAsync();

        Assert.Contains("UNIQUE", indice);
        Assert.Equal("CASCADE", cascade);
    }
}
