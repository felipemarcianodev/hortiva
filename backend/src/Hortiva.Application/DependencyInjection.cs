using Hortiva.Application.Services;
using Hortiva.Domain.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Application;

public static class DependencyInjection
{
    /// <summary>Registra os serviços de aplicação e os serviços de domínio que eles usam.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ProjetoVersionamentoService>();
        services.AddSingleton<ProjetoImportacaoService>();
        services.AddScoped<IProjetoAppService, ProjetoAppService>();
        return services;
    }
}
