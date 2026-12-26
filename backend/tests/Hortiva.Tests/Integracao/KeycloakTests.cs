using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using DotNet.Testcontainers.Networks;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Testcontainers.PostgreSql;

namespace Hortiva.Tests.Integracao;

/// <summary>O Keycloak de verdade, com a imagem e o realm do repositório e um usuário vindo das variáveis de ambiente.</summary>
public class KeycloakDoHortiva : IAsyncLifetime
{
    public const string Endereco = "http://localhost:4210";
    public const string Senha = "senha-dos-testes";
    public INetwork Rede { get; } = new NetworkBuilder().Build();
    private PostgreSqlContainer _banco = null!;
    private IContainer _container = null!;

    public string Base => $"http://localhost:{_container.GetMappedPublicPort(8080)}/sso";

    public async Task InitializeAsync()
    {
        var pasta = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(pasta!.FullName, "docker", "Dockerfile.keycloak"))) pasta = pasta.Parent;
        var imagem = new ImageFromDockerfileBuilder().WithDockerfileDirectory(Path.Combine(pasta.FullName, "docker")).WithDockerfile("Dockerfile.keycloak").Build();
        await imagem.CreateAsync();

        _banco = new PostgreSqlBuilder("postgres:16-alpine").WithDatabase("keycloak").WithUsername("hortiva").WithPassword("hortiva").WithNetwork(Rede).WithNetworkAliases("postgres").Build();
        await _banco.StartAsync();
        _container = new ContainerBuilder(imagem)
            .WithPortBinding(8080, true)
            .WithNetwork(Rede)
            .WithNetworkAliases("keycloak")
            .WithEnvironment(new Dictionary<string, string>
            {
                ["KC_BOOTSTRAP_ADMIN_USERNAME"] = "admin", ["KC_BOOTSTRAP_ADMIN_PASSWORD"] = "admin-dos-testes",
                ["KC_HTTP_ENABLED"] = "true", ["KC_DB_URL"] = "jdbc:postgresql://postgres:5432/keycloak",
                ["KC_DB_USERNAME"] = "hortiva", ["KC_DB_PASSWORD"] = "hortiva",
                ["KC_HOSTNAME_STRICT"] = "false", ["KC_PROXY_HEADERS"] = "xforwarded",
                ["HORTIVA_USUARIO"] = "pessoa", ["HORTIVA_SENHA"] = Senha, ["HORTIVA_EMAIL"] = "pessoa@exemplo.com.br",
                ["HORTIVA_NOME"] = "Pessoa", ["HORTIVA_SOBRENOME"] = "de Teste",
            })
            .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(8080).ForPath("/sso/realms/hortiva")))
            .Build();
        await _container.StartAsync();
    }

    public async Task DisposeAsync()
    {
        await _container.DisposeAsync();
        await _banco.DisposeAsync();
        await Rede.DisposeAsync();
    }
}

/// <summary>Entra pela tela do Keycloak como o navegador faz, com código de autorização e PKCE.</summary>
public class NavegadorDoKeycloak(string origem, string sso, HttpClient navegador)
{
    private readonly Dictionary<string, string> _cookies = [];

    /// <summary>Faz o papel do front no computador, que repassa o /sso e diz de que endereço o pedido veio.</summary>
    public NavegadorDoKeycloak(KeycloakDoHortiva keycloak) : this(KeycloakDoHortiva.Endereco, keycloak.Base, new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
    {
        DefaultRequestHeaders = { { "X-Forwarded-Host", new Uri(KeycloakDoHortiva.Endereco).Authority }, { "X-Forwarded-Proto", "http" } },
    })
    {
    }

    public async Task<HttpResponseMessage> IrAsync(HttpMethod metodo, string url, Dictionary<string, string>? campos = null)
    {
        using var pedido = new HttpRequestMessage(metodo, url.Replace($"{origem}/sso", sso));
        if (campos is not null) pedido.Content = new FormUrlEncodedContent(campos);
        if (_cookies.Count > 0) pedido.Headers.Add("Cookie", string.Join("; ", _cookies.Select(c => $"{c.Key}={c.Value}")));
        var resposta = await navegador.SendAsync(pedido);
        if (resposta.Headers.TryGetValues("Set-Cookie", out var novos))
            foreach (var par in novos.Select(n => n.Split(';')[0].Split('=', 2))) _cookies[par[0]] = par[1];
        return resposta;
    }

    public async Task<HttpResponseMessage> EntrarAsync(string senha, string verificador)
    {
        var desafio = Convert.ToBase64String(SHA256.HashData(Encoding.ASCII.GetBytes(verificador))).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var pagina = await IrAsync(HttpMethod.Get, $"{sso}/realms/hortiva/protocol/openid-connect/auth?client_id=hortiva-web&response_type=code" +
            $"&scope=openid&redirect_uri={Uri.EscapeDataString(origem + "/")}&code_challenge={desafio}&code_challenge_method=S256");
        var html = await pagina.Content.ReadAsStringAsync();
        Assert.Contains("css/hortiva.css", html);
        Assert.Contains("lang=\"pt-BR\"", html);
        var acao = WebUtility.HtmlDecode(Regex.Match(html, "action=\"([^\"]+)\"").Groups[1].Value);
        return await IrAsync(HttpMethod.Post, acao, new() { ["username"] = "pessoa", ["password"] = senha });
    }

    public async Task<string> TokenAsync()
    {
        var verificador = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var volta = await EntrarAsync(KeycloakDoHortiva.Senha, verificador);
        Assert.Equal(HttpStatusCode.Redirect, volta.StatusCode);
        Assert.StartsWith(origem + "/?", volta.Headers.Location!.ToString());
        var codigo = Regex.Match(volta.Headers.Location.Query, "[?&]code=([^&]+)").Groups[1].Value;
        var resposta = await IrAsync(HttpMethod.Post, $"{sso}/realms/hortiva/protocol/openid-connect/token", new()
        {
            ["grant_type"] = "authorization_code", ["client_id"] = "hortiva-web", ["code"] = codigo,
            ["redirect_uri"] = origem + "/", ["code_verifier"] = verificador,
        });
        return (string)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["access_token"]!;
    }
}

public class KeycloakTests(KeycloakDoHortiva keycloak, HortivaApiFactory factory) : IClassFixture<KeycloakDoHortiva>, IClassFixture<HortivaApiFactory>
{
    private readonly NavegadorDoKeycloak _navegador = new(keycloak);

    [Fact]
    public async Task Login_UsuarioDoEnv_EntraNaApiComOIdFixoDoDono()
    {
        var token = await _navegador.TokenAsync();

        Assert.Equal(HortivaApiFactory.IdDoDono.ToString(), new JsonWebToken(token).Subject);
        // A API de verdade, buscando as chaves neste Keycloak: a rota do administrador prova o emissor, o público e o papel.
        using var api = factory.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
            o.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
                $"{keycloak.Base}/realms/hortiva/.well-known/openid-configuration", new OpenIdConnectConfigurationRetriever(), new HttpDocumentRetriever { RequireHttps = false }))));
        var cliente = api.CreateClient();
        cliente.DefaultRequestHeaders.Authorization = new("Bearer", token);
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/projetos")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await cliente.GetAsync("/api/configuracoes/email")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.ClienteCom(token).GetAsync("/api/projetos")).StatusCode);
    }

    [Fact]
    public async Task Login_SenhaErradaOuSenhaDiretoPelaApi_NaoDaToken()
    {
        Assert.Equal(HttpStatusCode.OK, (await _navegador.EntrarAsync("errada", "x")).StatusCode);

        var direto = await _navegador.IrAsync(HttpMethod.Post, $"{keycloak.Base}/realms/hortiva/protocol/openid-connect/token", new()
        {
            ["grant_type"] = "password", ["client_id"] = "hortiva-web", ["username"] = "pessoa", ["password"] = KeycloakDoHortiva.Senha,
        });
        Assert.Equal(HttpStatusCode.BadRequest, direto.StatusCode);
    }
}
