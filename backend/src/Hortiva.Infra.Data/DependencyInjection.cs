using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Hortiva.Infra.Data.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Infra.Data;

public static class DependencyInjection
{
    /// <summary>Registra o DbContext (PostgreSQL, snake_case) e os repositórios.</summary>
    public static IServiceCollection AddInfraData(this IServiceCollection services, string conexao)
    {
        services.AddDbContext<HortivaDbContext>(options => options
            .UseNpgsql(conexao, npgsql => npgsql.MigrationsAssembly(typeof(HortivaDbContext).Assembly.GetName().Name))
            .UseSnakeCaseNamingConvention());

        services.AddScoped<IProjetoRepositorio, ProjetoRepositorio>();
        services.AddScoped<IProjetoVersaoRepositorio, ProjetoVersaoRepositorio>();
        services.AddScoped<ICadernoRepositorio, CadernoRepositorio>();
        services.AddScoped<IAgenteRepositorio, AgenteRepositorio>();
        services.AddScoped<ILojaRepositorio, LojaRepositorio>();
        services.AddScoped<ICatalogoRepositorio, CatalogoRepositorio>();
        services.AddScoped<IUnidadeDeTrabalho, UnidadeDeTrabalho>();
        return services;
    }
}
