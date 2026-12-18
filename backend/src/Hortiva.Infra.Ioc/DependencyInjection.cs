using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Infra.Ioc;

public static class DependencyInjection
{
    public const string NomeDaConexao = "Hortiva";

    /// <summary>Registra a Application e a Infra.Data. A API chama só este método (ADR-002).</summary>
    public static IServiceCollection AddHortiva(this IServiceCollection services, IConfiguration configuration)
    {
        var conexao = configuration.GetConnectionString(NomeDaConexao)
            ?? throw new InvalidOperationException($"Falta a connection string '{NomeDaConexao}'.");

        services.AddDbContext<HortivaDbContext>(options => options
            .UseNpgsql(conexao, npgsql => npgsql.MigrationsAssembly(typeof(HortivaDbContext).Assembly.GetName().Name))
            .UseSnakeCaseNamingConvention());

        services.AddHealthChecks().AddDbContextCheck<HortivaDbContext>("banco");

        return services;
    }

    /// <summary>Aplica as migrations pendentes. Chamado no início da API quando a configuração pede.</summary>
    public static async Task AplicarMigracoesAsync(this IServiceProvider services, CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();
        await contexto.Database.MigrateAsync(cancellationToken);
    }
}
