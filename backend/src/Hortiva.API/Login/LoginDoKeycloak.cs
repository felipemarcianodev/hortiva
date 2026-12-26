using Hortiva.API.Dtos;
using Hortiva.Application.Common;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;

namespace Hortiva.API.Login;

/// <summary>
/// Login pelo Keycloak (ADR-009). Toda rota exige um token válido por padrão; ficam de fora só as marcadas com AllowAnonymous
/// (a saúde e o MCP, que tem o próprio token). O e-mail do servidor, que vale para todos, exige o papel de administrador.
/// </summary>
public static class LoginDoKeycloak
{
    public const string Administrador = "administrador";
    private const string PapelDeAdministrador = "admin";

    public static IServiceCollection AddLoginDoKeycloak(this IServiceCollection services, IConfiguration configuracao)
    {
        var secao = configuracao.GetSection("Login");
        var servidor = Obrigatorio(secao, "Servidor");
        // O do Wi-Fi é o mesmo Keycloak visto pela rede de casa (ADR-011).
        string[] emissores = [Obrigatorio(secao, "Emissor"), .. secao["EmissorDoWifi"] is { Length: > 0 } wifi ? [wifi] : Array.Empty<string>()];
        var publico = Obrigatorio(secao, "Publico");

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(opcoes =>
        {
            // O Servidor é por onde a API busca as chaves (rede do Docker); o Emissor é o endereço que o navegador usa.
            opcoes.Authority = servidor;
            opcoes.RequireHttpsMetadata = secao.GetValue("ExigirHttps", true);
            opcoes.MapInboundClaims = false;
            opcoes.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuers = emissores,
                ValidAudience = publico,
                ClockSkew = TimeSpan.FromMinutes(1),
                NameClaimType = "preferred_username",
                RoleClaimType = "roles",
            };
            opcoes.Events = new JwtBearerEvents
            {
                OnTokenValidated = contexto =>
                {
                    if (Guid.TryParse(contexto.Principal?.FindFirst("sub")?.Value, out var id))
                        contexto.HttpContext.RequestServices.GetRequiredService<UsuarioAtual>().Definir(id);
                    else
                        contexto.Fail("O token não traz o usuário.");
                    return Task.CompletedTask;
                },
                OnChallenge = async contexto =>
                {
                    contexto.HandleResponse();
                    contexto.Response.Headers.WWWAuthenticate = "Bearer";
                    contexto.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    await contexto.Response.WriteAsJsonAsync(new ErroDto("nao-autenticado", "Entre de novo para continuar."));
                },
                OnForbidden = contexto =>
                {
                    contexto.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return contexto.Response.WriteAsJsonAsync(new ErroDto("sem-permissao", "Só o administrador pode fazer isso."));
                },
            };
        });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Administrador, p => p.RequireAuthenticatedUser().RequireRole(PapelDeAdministrador));
        return services;
    }

    private static string Obrigatorio(IConfigurationSection secao, string chave) =>
        secao[chave] is { Length: > 0 } valor ? valor : throw new InvalidOperationException($"Falta a configuração '{secao.Path}:{chave}'.");
}
