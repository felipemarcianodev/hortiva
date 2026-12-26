using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Hortiva.Application.Common;
using Hortiva.Infra.Data.Context;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class LoginApiTests(HortivaApiFactory factory)
{
    private readonly HttpClient _dono = factory.CreateClient();
    private readonly HttpClient _outro = factory.ClienteCom(HortivaApiFactory.CriarToken(Guid.NewGuid().ToString(), []));

    private static readonly object Dados = new { cfg = new { }, seq = 1, objs = Array.Empty<object>(), quotes = new { } };

    private async Task<string> CriarProjetoAsync() =>
        (string)(await (await _dono.PostAsJsonAsync("/api/projetos", new { nome = "Do dono", dados = Dados })).Content.ReadFromJsonAsync<JsonNode>())!["id"]!;

    [Theory]
    [InlineData("/api/projetos")]
    [InlineData("/api/lojas")]
    [InlineData("/api/agentes/tokens")]
    [InlineData("/api/configuracoes/email")]
    [InlineData("/api/preferencias")]
    public async Task Get_SemToken_Retorna401NoFormatoDoContrato(string rota)
    {
        var resposta = await factory.ClienteCom(null).GetAsync(rota);

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        Assert.Equal("nao-autenticado", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    [Fact]
    public void Rotas_SemLogin_SaoSoASaudeEOMcp()
    {
        var livres = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .Where(e => e.Metadata.GetMetadata<IAllowAnonymous>() is not null)
            .Select(e => e.Metadata.GetMetadata<ControllerActionDescriptor>()?.ControllerName ?? e.DisplayName)
            .Distinct();

        Assert.Equal(["Health checks", "Mcp"], livres.Order());
    }

    [Fact]
    public async Task Get_TokenDeOutroPublicoEmissorChaveOuVencido_Retorna401()
    {
        string[] recusados =
        [
            HortivaApiFactory.CriarToken(publico: "account"),
            HortivaApiFactory.CriarToken(emissor: "http://outro/realms/hortiva"),
            HortivaApiFactory.CriarToken(minutos: -5),
            HortivaApiFactory.CriarToken(sub: "sem-guid"),
            HortivaApiFactory.CriarToken(chave: new SymmetricSecurityKey(new byte[64])),
        ];

        foreach (var token in recusados)
            Assert.Equal(HttpStatusCode.Unauthorized, (await factory.ClienteCom(token).GetAsync("/api/projetos")).StatusCode);
    }

    [Fact]
    public async Task Projeto_DeOutroUsuario_NaoApareceEmNenhumaRota()
    {
        var id = await CriarProjetoAsync();
        var url = $"/api/projetos/{id}";
        var versao = (string)(await _dono.GetFromJsonAsync<JsonArray>($"{url}/versoes"))![0]!["id"]!;

        Assert.DoesNotContain(id, await _outro.GetStringAsync("/api/projetos"));
        HttpResponseMessage[] respostas =
        [
            await _outro.GetAsync(url),
            await _outro.PutAsJsonAsync(url, new { nome = "x", dados = Dados, versao = 1 }),
            await _outro.DeleteAsync(url),
            await _outro.GetAsync($"{url}/versoes"),
            await _outro.PostAsJsonAsync($"{url}/versoes/{versao}/restaurar", new { versao = 1 }),
            await _outro.GetAsync($"{url}/caderno"),
            await _outro.PostAsJsonAsync($"{url}/caderno/registros", new { tipo = 1, texto = "x" }),
            await _outro.GetAsync($"{url}/lembretes"),
            await _outro.PostAsJsonAsync($"{url}/lembretes", new { texto = "x", doPasso = false, quando = "2099-01-01T08:00" }),
        ];

        Assert.All(respostas, r => Assert.Equal(HttpStatusCode.NotFound, r.StatusCode));
        Assert.Equal(HttpStatusCode.OK, (await _dono.GetAsync(url)).StatusCode);
    }

    [Fact]
    public async Task TokenDeAgente_SoAlcancaOsProjetosDeQuemCriou()
    {
        var id = await CriarProjetoAsync();
        var criado = (await (await _outro.PostAsJsonAsync("/api/agentes/tokens", new { nome = "De outro" })).Content.ReadFromJsonAsync<JsonNode>())!;
        using var pedido = new HttpRequestMessage(HttpMethod.Post, "/api/mcp")
        {
            Content = JsonContent.Create(new { jsonrpc = "2.0", id = 1, method = "tools/call", @params = new { name = "listar_projetos", arguments = new { } } }),
        };
        pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", (string?)criado["texto"]);

        var resposta = await _dono.SendAsync(pedido);

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.DoesNotContain(id, await resposta.Content.ReadAsStringAsync());
        Assert.DoesNotContain("De outro", await _dono.GetStringAsync("/api/agentes/tokens"));
        Assert.DoesNotContain("De outro", await _dono.GetStringAsync("/api/agentes/chamadas"));
    }

    [Fact]
    public async Task Email_SemOPapelDeAdministrador_Retorna403()
    {
        var resposta = await _outro.GetAsync("/api/configuracoes/email");

        Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        Assert.Equal("sem-permissao", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["codigo"]);
    }

    [Fact]
    public async Task Contexto_SemUsuarioDefinido_NaoMostraNada()
    {
        await CriarProjetoAsync();
        using var escopo = factory.Services.CreateScope();
        var contexto = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();

        Assert.False(await contexto.Projetos.AnyAsync());
        Assert.False(await contexto.ProjetoVersoes.AnyAsync());
        Assert.False(await contexto.Cadernos.AnyAsync());
        Assert.Throws<InvalidOperationException>(() => escopo.ServiceProvider.GetRequiredService<UsuarioAtual>().Exigir());
    }
}
