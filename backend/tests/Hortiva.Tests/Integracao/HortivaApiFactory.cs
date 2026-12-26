using System.Net.Http.Headers;
using Hortiva.Application.Common;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Testcontainers.PostgreSql;

namespace Hortiva.Tests.Integracao;

/// <summary>
/// Sobe a API contra um PostgreSQL 16 real (Testcontainers), com as migrations aplicadas. O login passa pela validação real do
/// token, com uma chave só dos testes no lugar das do Keycloak; todo cliente já nasce logado como o dono.
/// </summary>
public class HortivaApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    /// <summary>O ID fixo do dono: o mesmo do realm do Keycloak e da migration que dá dono aos projetos antigos.</summary>
    public static readonly Guid IdDoDono = Guid.Parse("b6a1f0c2-7d3e-4c58-9a41-2f8e5d7c1a90");

    public const string Emissor = "http://localhost:4210/sso/realms/hortiva";
    private static readonly SymmetricSecurityKey Chave = new(System.Security.Cryptography.RandomNumberGenerator.GetBytes(64));

    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("hortiva")
        .WithUsername("hortiva")
        .WithPassword("hortiva")
        .Build();

    public string Conexao => _postgres.GetConnectionString();

    /// <summary>Token como o do Keycloak. Os parâmetros servem para montar os casos recusados.</summary>
    public static string CriarToken(
        string? sub = null, string[]? papeis = null, string publico = "hortiva-api", string emissor = Emissor, int minutos = 10, SecurityKey? chave = null) =>
        new JsonWebTokenHandler { SetDefaultTimesOnTokenCreation = false }.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = emissor,
            Audience = publico,
            Expires = DateTime.UtcNow.AddMinutes(minutos),
            Claims = new Dictionary<string, object> { ["sub"] = sub ?? IdDoDono.ToString(), ["preferred_username"] = "teste", ["roles"] = papeis ?? ["admin"] },
            SigningCredentials = new SigningCredentials(chave ?? Chave, SecurityAlgorithms.HmacSha256),
        });

    public HttpClient ClienteCom(string? token)
    {
        var cliente = CreateClient();
        cliente.DefaultRequestHeaders.Authorization = token is null ? null : new AuthenticationHeaderValue("Bearer", token);
        return cliente;
    }

    protected override void ConfigureClient(HttpClient client)
    {
        base.ConfigureClient(client);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", CriarToken());
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testes");
        builder.UseSetting("ConnectionStrings:Hortiva", _postgres.GetConnectionString());
        builder.UseSetting("Banco:AplicarMigracoesAoIniciar", "true");
        builder.UseSetting("Lembretes:Ligados", "false");
        builder.UseSetting("Backup:Ligado", "false");
        builder.UseSetting("Segredos:PastaDasChaves", Path.Combine(Path.GetTempPath(), "hortiva-testes-chaves"));
        builder.UseSetting("Mcp:RequisicoesPorMinuto", "100000");
        builder.UseSetting("Login:Emissor", Emissor);
        builder.ConfigureTestServices(servicos => servicos.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, opcoes =>
        {
            var configuracao = new OpenIdConnectConfiguration { Issuer = Emissor };
            configuracao.SigningKeys.Add(Chave);
            opcoes.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(configuracao);
        }));
    }

    public Task InitializeAsync() => _postgres.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _postgres.DisposeAsync();
    }
}

public static class EscoposDeTeste
{
    /// <summary>Escopo que enxerga os dados de todos, para o teste conferir o banco.</summary>
    public static IServiceScope CriarEscopoDeSistema(this IServiceProvider servicos)
    {
        var escopo = servicos.CreateScope();
        escopo.ServiceProvider.GetRequiredService<UsuarioAtual>().AgirComoSistema();
        return escopo;
    }
}

[CollectionDefinition(Nome)]
public class ColecaoDaApi : ICollectionFixture<HortivaApiFactory>
{
    public const string Nome = "API com PostgreSQL";
}
