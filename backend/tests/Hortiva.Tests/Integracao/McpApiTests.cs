using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Infra.Data.Context;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class McpApiTests(HortivaApiFactory factory)
{
    private readonly HttpClient _cliente = factory.CreateClient();

    private async Task<(Guid Id, string Texto)> CriarTokenAsync(int? escopo = 2, string nome = "Notebook")
    {
        var resposta = await _cliente.PostAsJsonAsync("/api/agentes/tokens", new { nome, escopo });
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var corpo = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        return (corpo["token"]!["id"]!.GetValue<Guid>(), (string)corpo["texto"]!);
    }

    private static async Task<HttpResponseMessage> EnviarAsync(HttpClient cliente, string? token, string corpo, string? origem = null)
    {
        using var pedido = new HttpRequestMessage(HttpMethod.Post, "/api/mcp") { Content = new StringContent(corpo, Encoding.UTF8, "application/json") };
        if (token is not null) pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (origem is not null) pedido.Headers.Add("Origin", origem);
        return await cliente.SendAsync(pedido);
    }

    private async Task<JsonNode> RpcAsync(string token, string metodo, object? parametros = null)
    {
        var corpo = new JsonObject { ["jsonrpc"] = "2.0", ["id"] = 7, ["method"] = metodo, ["params"] = System.Text.Json.JsonSerializer.SerializeToNode(parametros ?? new { }) };
        var resposta = await EnviarAsync(_cliente, token, corpo.ToJsonString());
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var json = (await resposta.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal(7, (int?)json["id"]);
        return json;
    }

    private async Task<JsonNode> ChamarAsync(string token, string ferramenta, object argumentos) =>
        (await RpcAsync(token, "tools/call", new { name = ferramenta, arguments = argumentos }))["result"]!;

    private static string TextoDe(JsonNode resultado) => (string)resultado["content"]![0]!["text"]!;

    [Fact]
    public async Task Initialize_VersaoConhecidaEDesconhecida_NegociaAVersao()
    {
        var (_, token) = await CriarTokenAsync();

        Assert.Equal("2025-03-26", (string?)(await RpcAsync(token, "initialize", new { protocolVersion = "2025-03-26" }))["result"]!["protocolVersion"]);
        Assert.Equal("2025-06-18", (string?)(await RpcAsync(token, "initialize", new { protocolVersion = "1999-01-01" }))["result"]!["protocolVersion"]);
    }

    [Fact]
    public async Task ToolsList_TokenQueRegistra_TrazSoAsSeisFerramentasDoCaderno()
    {
        var (_, token) = await CriarTokenAsync();

        var nomes = (await RpcAsync(token, "tools/list"))["result"]!["tools"]!.AsArray().Select(t => (string)t!["name"]!);

        Assert.Equal(["listar_projetos", "ler_caderno", "criar_ideia", "acrescentar_registro", "mudar_situacao", "definir_proximo_passo"], nomes);
    }

    [Fact]
    public async Task ToolsCall_CriaIdeiaERegistra_ApareceNoCadernoComAOrigem()
    {
        var (_, token) = await CriarTokenAsync(nome: "Claude do notebook");
        var ideia = (await ChamarAsync(token, "criar_ideia", new { nome = "Minhocário" }))["structuredContent"]!;
        var projetoId = (string)ideia["projetoId"]!;
        Assert.Equal("ideia", (string?)ideia["situacao"]);

        Assert.False((bool)(await ChamarAsync(token, "acrescentar_registro", new { projetoId, tipo = "decisao", texto = "Usar caixas", motivo = "Ocupam pouco" }))["isError"]!);
        await ChamarAsync(token, "mudar_situacao", new { projetoId, situacao = "ativo" });
        var passo = await ChamarAsync(token, "definir_proximo_passo", new { projetoId, texto = "Medir a área", data = "2027-02-01" });
        Assert.Equal("2027-02-01", (string?)passo["structuredContent"]!["proximoPasso"]!["data"]);

        var naTela = (await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{projetoId}/caderno"))!;
        var registros = naTela["registros"]!.AsArray();
        Assert.Equal(4, registros.Count);
        Assert.All(registros, r => Assert.Equal((int)EnumOrigemRegistro.Mcp, (int?)r!["origem"]));
        Assert.All(registros, r => Assert.Equal("Claude do notebook", (string?)r!["origemNome"]));

        // O dono desfaz pela tela e o agente deixa de ver.
        await _cliente.PostAsync($"/api/projetos/{projetoId}/caderno/registros/{(string)registros[0]!["id"]!}/desfazer", null);
        var lido = (await ChamarAsync(token, "ler_caderno", new { projetoId, limite = 2 }))["structuredContent"]!;
        Assert.Null(lido["proximoPasso"]);
        Assert.Equal(3, (int?)lido["totalDeRegistros"]);
        Assert.Equal(2, lido["registros"]!.AsArray().Count);
    }

    [Fact]
    public async Task ToolsCall_BuscaSemAcento_AchaOProjeto()
    {
        var (_, token) = await CriarTokenAsync();
        await ChamarAsync(token, "criar_ideia", new { nome = "Estação de compostagem" });

        var resposta = await ChamarAsync(token, "listar_projetos", new { busca = "estacao de comp", situacao = "ideia" });

        Assert.NotEmpty(resposta["structuredContent"]!["projetos"]!.AsArray());
        Assert.Contains("Estação", TextoDe(resposta));
    }

    [Fact]
    public async Task ToolsCall_TokenSoDeLeitura_LeMasNaoGrava()
    {
        var (_, token) = await CriarTokenAsync(escopo: null);

        Assert.Equal(2, (await RpcAsync(token, "tools/list"))["result"]!["tools"]!.AsArray().Count);
        Assert.Equal(-32602, (int?)(await RpcAsync(token, "tools/call", new { name = "criar_ideia", arguments = new { nome = "Não pode entrar" } }))["error"]!["code"]);
        Assert.DoesNotContain("Não pode entrar", await _cliente.GetStringAsync("/api/projetos"));
    }

    public static TheoryData<string, string, string> ArgumentosInvalidos => new()
    {
        { "acrescentar_registro", """{"tipo":"link","url":"javascript:alert(1)"}""", "http" },
        { "acrescentar_registro", """{"tipo":"decisao","texto":"x"}""", "Motivo" },
        { "acrescentar_registro", """{"tipo":4,"texto":"x"}""", "tipo" },
        { "mudar_situacao", """{"situacao":"excluido"}""", "situação" },
        { "definir_proximo_passo", """{"texto":"x","data":"10/01/2027"}""", "AAAA-MM-DD" },
        { "definir_proximo_passo", "{}", "obrigatório" },
    };

    [Theory]
    [MemberData(nameof(ArgumentosInvalidos))]
    public async Task ToolsCall_ArgumentoInvalido_DevolveErroENaoGrava(string ferramenta, string argumentos, string trecho)
    {
        var (_, token) = await CriarTokenAsync();
        var projetoId = (string)(await ChamarAsync(token, "criar_ideia", new { nome = "Alvo" }))["structuredContent"]!["projetoId"]!;
        var args = JsonNode.Parse(argumentos)!;
        args["projetoId"] = projetoId;

        var resposta = await ChamarAsync(token, ferramenta, args);

        Assert.True((bool)resposta["isError"]!);
        Assert.Contains(trecho, TextoDe(resposta));
        Assert.Single((await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{projetoId}/caderno"))!["registros"]!.AsArray());
    }

    [Fact]
    public async Task ToolsCall_ProjetoInexistenteOuIdInvalido_DevolveErro()
    {
        var (_, token) = await CriarTokenAsync();

        Assert.Contains("não encontrado", TextoDe(await ChamarAsync(token, "ler_caderno", new { projetoId = Guid.NewGuid() })));
        Assert.Contains("listar_projetos", TextoDe(await ChamarAsync(token, "ler_caderno", new { projetoId = "abc" })));
    }

    [Fact]
    public async Task Post_SemTokenErradoVencidoOuRevogado_Retorna401()
    {
        const string ping = """{"jsonrpc":"2.0","id":1,"method":"ping"}""";
        var (id, token) = await CriarTokenAsync();
        var (idVencido, vencido) = await CriarTokenAsync();
        using (var escopo = factory.Services.CriarEscopoDeSistema())
            await escopo.ServiceProvider.GetRequiredService<HortivaDbContext>().TokensDeAgente.Where(t => t.Id == idVencido)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.ExpiraEm, DateTime.UtcNow.AddMinutes(-1)));
        Assert.Equal(HttpStatusCode.OK, (await EnviarAsync(_cliente, token, ping)).StatusCode);

        await _cliente.PostAsync($"/api/agentes/tokens/{id}/revogar", null);

        foreach (var t in new[] { null, "hor_mcp_errado", "outra-coisa", token, vencido })
            Assert.Equal(HttpStatusCode.Unauthorized, (await EnviarAsync(_cliente, t, ping)).StatusCode);
    }

    [Fact]
    public async Task Post_NotificacaoJsonInvalidoELote_SeguemOProtocolo()
    {
        var (_, token) = await CriarTokenAsync();

        Assert.Equal(HttpStatusCode.Accepted, (await EnviarAsync(_cliente, token, """{"jsonrpc":"2.0","method":"notifications/initialized"}""")).StatusCode);
        Assert.Contains("-32700", await (await EnviarAsync(_cliente, token, "{")).Content.ReadAsStringAsync());
        Assert.Contains("-32600", await (await EnviarAsync(_cliente, token, "[]")).Content.ReadAsStringAsync());
        Assert.Equal(-32601, (int?)(await RpcAsync(token, "resources/list"))["error"]!["code"]);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _cliente.GetAsync("/api/mcp")).StatusCode);
    }

    [Fact]
    public async Task Post_OrigemOuHostDeFora_Recusa()
    {
        const string ping = """{"jsonrpc":"2.0","id":1,"method":"ping"}""";
        var (_, token) = await CriarTokenAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await EnviarAsync(_cliente, token, ping, "https://site-qualquer.com")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await EnviarAsync(_cliente, token, ping, "http://localhost:4210")).StatusCode);

        using var pedido = new HttpRequestMessage(HttpMethod.Get, "/api/projetos");
        pedido.Headers.Host = "site-qualquer.com";
        Assert.Equal(HttpStatusCode.BadRequest, (await _cliente.SendAsync(pedido)).StatusCode);
    }

    [Fact]
    public async Task Token_NoBancoENaLista_FicaSoOHashEOComeco()
    {
        var (id, texto) = await CriarTokenAsync();

        Assert.DoesNotContain(texto, await _cliente.GetStringAsync("/api/agentes/tokens"));
        using var escopo = factory.Services.CriarEscopoDeSistema();
        var token = await escopo.ServiceProvider.GetRequiredService<HortivaDbContext>().TokensDeAgente.SingleAsync(t => t.Id == id);
        Assert.Equal(TokenDeAgente.CalcularHash(texto), token.Hash);
        Assert.Equal(texto[..12], token.Prefixo);
        Assert.Equal(90, (token.ExpiraEm - token.CriadoEm).Days);
    }

    [Theory]
    [InlineData("""{"nome":"ab"}""")]
    [InlineData("""{"nome":"Notebook","validadeEmDias":366}""")]
    [InlineData("""{"nome":"Notebook","validadeEmDias":0}""")]
    [InlineData("""{"nome":"Notebook","escopo":9}""")]
    public async Task CriarToken_DadosInvalidos_Retorna400(string corpo) =>
        Assert.Equal(HttpStatusCode.BadRequest, (await _cliente.PostAsync("/api/agentes/tokens", new StringContent(corpo, Encoding.UTF8, "application/json"))).StatusCode);

    [Fact]
    public async Task Auditoria_ChamadaCertaEErrada_RegistraSemOTexto()
    {
        var (_, token) = await CriarTokenAsync(nome: "Auditado " + Guid.NewGuid().ToString("N")[..8]);
        var projetoId = (string)(await ChamarAsync(token, "criar_ideia", new { nome = "Segredo do nome" }))["structuredContent"]!["projetoId"]!;
        await ChamarAsync(token, "acrescentar_registro", new { projetoId, tipo = "anotacao", texto = "Segredo do texto" });
        await ChamarAsync(token, "mudar_situacao", new { projetoId, situacao = "x" });

        var bruto = await _cliente.GetStringAsync("/api/agentes/chamadas");

        Assert.DoesNotContain("Segredo", bruto);
        var chamadas = JsonNode.Parse(bruto)!.AsArray().Take(3).ToList();
        Assert.Equal([false, true, true], chamadas.Select(c => (bool)c!["sucesso"]!));
        Assert.All(chamadas, c => Assert.Equal(projetoId, (string?)c!["projetoId"]));
    }

    [Fact]
    public async Task ToolsCall_NoTetoDiario_RecusaSemGravar()
    {
        var (id, token) = await CriarTokenAsync();
        using (var escopo = factory.Services.CriarEscopoDeSistema())
        {
            var contexto = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();
            contexto.ChamadasDeAgente.AddRange(Enumerable.Range(0, ChamadaDeAgente.MaximoPorDia)
                .Select(_ => ChamadaDeAgente.Registrar(id, "x", "listar_projetos", null, null, 1, DateTime.UtcNow)));
            await contexto.SaveChangesAsync();
        }

        Assert.Equal(-32000, (int?)(await RpcAsync(token, "tools/call", new { name = "listar_projetos", arguments = new { } }))["error"]!["code"]);
        Assert.NotNull((await RpcAsync(token, "ping"))["result"]);
    }

    [Fact]
    public async Task Post_AcimaDoLimitePorMinuto_Retorna429()
    {
        using var apertada = factory.WithWebHostBuilder(b => b.UseSetting("Mcp:RequisicoesPorMinuto", "2"));
        var cliente = apertada.CreateClient();

        var status = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++) status.Add((await EnviarAsync(cliente, $"hor_mcp_inventado{i}", "{}")).StatusCode);

        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests], status);
    }
}
