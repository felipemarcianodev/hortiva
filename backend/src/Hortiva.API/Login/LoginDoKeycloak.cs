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

    public static IServiceCollection AddLoginKeycloak(this IServiceCollection services, IConfiguration configuracao)
    {
        var secao = configuracao.GetSection("Login");
        // O Servidor é por onde a API busca as chaves (rede do Docker); o Emissor é o endereço que o navegador usa.
        var servidor = ExigirValor(secao, "Servidor");
        var validacao = MontarValidacao(secao);

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(opcoes =>
        {
            opcoes.Authority = servidor;
            opcoes.RequireHttpsMetadata = secao.GetValue("ExigirHttps", true);
            opcoes.MapInboundClaims = false;
            opcoes.TokenValidationParameters = validacao;
            opcoes.Events = new JwtBearerEvents { OnTokenValidated = DefinirUsuario, OnChallenge = RecusarAnonimoAsync, OnForbidden = RecusarPermissaoAsync };
        });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Administrador, p => p.RequireAuthenticatedUser().RequireRole(PapelDeAdministrador));
        return services;
    }

    private static TokenValidationParameters MontarValidacao(IConfigurationSection secao)
    {
        // O do Wi-Fi é o mesmo Keycloak visto pela rede de casa (ADR-011).
        string[] emissores = [ExigirValor(secao, "Emissor"), .. secao["EmissorDoWifi"] is { Length: > 0 } wifi ? [wifi] : Array.Empty<string>()];
        return new TokenValidationParameters
        {
            ValidIssuers = emissores,
            ValidAudience = ExigirValor(secao, "Publico"),
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = "preferred_username",
            RoleClaimType = "roles",
        };
    }

    private static Task DefinirUsuario(TokenValidatedContext contexto)
    {
        if (Guid.TryParse(contexto.Principal?.FindFirst("sub")?.Value, out var id))
            contexto.HttpContext.RequestServices.GetRequiredService<UsuarioAtual>().Definir(id);
        else
            contexto.Fail("O token não traz o usuário.");
        return Task.CompletedTask;
    }

    private static Task RecusarAnonimoAsync(JwtBearerChallengeContext contexto)
    {
        contexto.HandleResponse();
        contexto.Response.Headers.WWWAuthenticate = "Bearer";
        contexto.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return contexto.Response.WriteAsJsonAsync(new ErroDto("nao-autenticado", "Entre de novo para continuar."));
    }

    private static Task RecusarPermissaoAsync(ForbiddenContext contexto)
    {
        contexto.Response.StatusCode = StatusCodes.Status403Forbidden;
        return contexto.Response.WriteAsJsonAsync(new ErroDto("sem-permissao", "Só o administrador pode fazer isso."));
    }

    private static string ExigirValor(IConfigurationSection secao, string chave) =>
        secao[chave] is { Length: > 0 } valor ? valor : throw new InvalidOperationException($"Falta a configuração '{secao.Path}:{chave}'.");
}
