using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Hortiva.Infra.Data.Repositories;
using Hortiva.Infra.Data.Servicos;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Infra.Data;

public static class DependencyInjection
{
    /// <summary>Registra o DbContext (PostgreSQL, snake_case) e os repositórios, o cofre de segredos, o envio de e-mail e as ferramentas do backup.</summary>
    public static IServiceCollection AddInfraData(this IServiceCollection services, OpcoesDasFerramentas ferramentas)
    {
        services.AddSingleton(ferramentas);
        services.AddSingleton<IFerramentasDeBackup, FerramentasDeBackup>();
        services.AddScoped<IBackupRepositorio, BackupRepositorio>();

        services.AddDbContext<HortivaDbContext>(options => options
            .UseNpgsql(ferramentas.Conexao, npgsql => npgsql.MigrationsAssembly(typeof(HortivaDbContext).Assembly.GetName().Name))
            .UseSnakeCaseNamingConvention());

        services.AddScoped<IProjetoRepositorio, ProjetoRepositorio>();
        services.AddScoped<IProjetoVersaoRepositorio, ProjetoVersaoRepositorio>();
        services.AddScoped<ICadernoRepositorio, CadernoRepositorio>();
        services.AddScoped<IAgenteRepositorio, AgenteRepositorio>();
        services.AddScoped<IPreferenciasRepositorio, PreferenciasRepositorio>();
        services.AddScoped<ILembreteRepositorio, LembreteRepositorio>();
        services.AddSingleton<ICofreDeSegredos, CofreDeSegredos>();
        services.AddSingleton<IEnviadorDeEmail, EnviadorDeEmail>();

        // Sem a pasta, valem as chaves do perfil do usuário; no Docker elas ficam num volume próprio, fora do banco.
        var protecao = services.AddDataProtection().SetApplicationName("hortiva");
        if (!string.IsNullOrWhiteSpace(ferramentas.PastaDasChaves)) protecao.PersistKeysToFileSystem(new DirectoryInfo(ferramentas.PastaDasChaves));

        services.AddScoped<ILojaRepositorio, LojaRepositorio>();
        services.AddScoped<ICatalogoRepositorio, CatalogoRepositorio>();
        services.AddScoped<IUnidadeDeTrabalho, UnidadeDeTrabalho>();
        return services;
    }
}
