using FluentValidation;
using Hortiva.Application.Common;
using Hortiva.Application.Mcp;
using Hortiva.Application.Services;
using Hortiva.Application.Validators;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Application;

public static class DependencyInjection
{
    /// <summary>Registra os serviços de aplicação e os serviços de domínio que eles usam.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services, OpcoesDoBackup backup)
    {
        services.AddSingleton(backup);
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<UsuarioAtual>();
        services.AddScoped<IUsuarioAtual>(s => s.GetRequiredService<UsuarioAtual>());
        services.AddSingleton<ProjetoVersionamentoService>();
        services.AddSingleton<ProjetoImportacaoService>();
        services.AddSingleton<PrecoImportacaoService>();
        services.AddScoped<ProjetoService>();
        services.AddSingleton<ICriadorRegistro, CriadorAnotacao>();
        services.AddSingleton<ICriadorRegistro, CriadorDecisao>();
        services.AddSingleton<ICriadorRegistro, CriadorLink>();
        services.AddScoped<CadernoService>();
        services.AddScoped<LembreteService>();
        services.AddScoped<EmailService>();
        services.AddScoped<BackupService>();
        services.AddScoped<TokenAgenteService>();
        services.AddScoped<PreferenciasService>();
        services.AddScoped<LojaService>();
        services.AddScoped<PrecoService>();
        services.AddValidatorsFromAssemblyContaining<DefinirPrecoValidator>(ServiceLifetime.Singleton);
        services.AddScoped<IProjetoAppService, ProjetoAppService>();
        services.AddScoped<ICadernoAppService, CadernoAppService>();
        services.AddScoped<IPreferenciasAppService, PreferenciasAppService>();
        services.AddScoped<ILembreteAppService, LembreteAppService>();
        services.AddScoped<IEnvioLembretesAppService, EnvioLembretesAppService>();
        services.AddScoped<IEmailAppService, EmailAppService>();
        services.AddScoped<IExecucaoBackupAppService, ExecucaoBackupAppService>();
        services.AddScoped<IBackupAppService, BackupAppService>();
        services.AddScoped<IAgenteAppService, AgenteAppService>();
        services.AddScoped<FerramentasDoCaderno>();
        services.AddScoped<IServidorMcp, ServidorMcp>();
        services.AddScoped<ICatalogoAppService, CatalogoAppService>();
        return services;
    }
}
