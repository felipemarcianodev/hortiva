using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

namespace Hortiva.Tests.Integracao;

/// <summary>Sobe a API contra um PostgreSQL 16 real (Testcontainers), com as migrations aplicadas.</summary>
public class HortivaApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder("postgres:16-alpine")
        .WithDatabase("hortiva")
        .WithUsername("hortiva")
        .WithPassword("hortiva")
        .Build();

    public string Conexao => _postgres.GetConnectionString();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testes");
        builder.UseSetting("ConnectionStrings:Hortiva", _postgres.GetConnectionString());
        builder.UseSetting("Banco:AplicarMigracoesAoIniciar", "true");
        builder.UseSetting("Lembretes:Ligados", "false");
        builder.UseSetting("Segredos:PastaDasChaves", Path.Combine(Path.GetTempPath(), "hortiva-testes-chaves"));
        builder.UseSetting("Mcp:RequisicoesPorMinuto", "100000");
    }

    public Task InitializeAsync() => _postgres.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _postgres.DisposeAsync();
    }
}

[CollectionDefinition(Nome)]
public class ColecaoDaApi : ICollectionFixture<HortivaApiFactory>
{
    public const string Nome = "API com PostgreSQL";
}
