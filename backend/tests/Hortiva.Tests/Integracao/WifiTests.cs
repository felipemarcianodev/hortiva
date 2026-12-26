using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography.X509Certificates;
using DotNet.Testcontainers.Builders;
using Testcontainers.PostgreSql;

namespace Hortiva.Tests.Integracao;

/// <summary>
/// O acesso pela rede de casa (ADR-011), com o Caddyfile, o certificado e o Keycloak do repositório: o aparelho confia só na
/// autoridade criada pelo script, entra pelo endereço da rede e alcança apenas o que precisa.
/// </summary>
public class WifiTests(KeycloakDoHortiva keycloak) : IClassFixture<KeycloakDoHortiva>
{
    [Fact]
    public async Task PelaRede_EntraComOMesmoLoginESoAlcancaOApp()
    {
        var raiz = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(raiz!.FullName, "docker", "wifi.sh"))) raiz = raiz.Parent;
        string Arquivo(params string[] partes) => Path.Combine([raiz.FullName, .. partes]);
        var pasta = Directory.CreateTempSubdirectory("hortiva-wifi-");
        try
        {
            using (var script = Process.Start("bash", [Arquivo("docker", "wifi", "criar-certificado.sh"), "127.0.0.1", pasta.FullName])) await script.WaitForExitAsync();
            Assert.Equal(["hortiva.crt", "hortiva.key", "publico"], pasta.EnumerateFileSystemInfos().Select(f => f.Name).Order());

            await using var imagem = new ImageFromDockerfileBuilder().WithDockerfileDirectory(Arquivo("backend")).WithDockerfile("src/Hortiva.API/Dockerfile").Build();
            await using var banco = new PostgreSqlBuilder("postgres:16-alpine").WithDatabase("hortiva").WithUsername("hortiva").WithPassword("hortiva")
                .WithNetwork(keycloak.Rede).WithNetworkAliases("banco-do-wifi").Build();
            await using var caddy = new ContainerBuilder("caddy:2.11.9-alpine").WithNetwork(keycloak.Rede).WithEnvironment("HORTIVA_WIFI_IP", "127.0.0.1")
                .WithPortBinding(4211, true).WithPortBinding(4212, true)
                .WithResourceMapping(FilePath.Of(Arquivo("docker", "wifi", "Caddyfile")), DirectoryPath.Of("/etc/caddy/"))
                .WithResourceMapping(FilePath.Of(Arquivo("docker", "wifi", "instalar.html")), DirectoryPath.Of("/etc/caddy/pagina/"))
                .WithResourceMapping(DirectoryPath.Of(pasta.FullName), DirectoryPath.Of("/certificados"))
                .WithResourceMapping("app-do-hortiva"u8.ToArray(), FilePath.Of("/srv/index.html"))
                .WithWaitStrategy(Wait.ForUnixContainer().UntilExternalTcpPortIsAvailable(4212)).Build();
            await Task.WhenAll(imagem.CreateAsync(), banco.StartAsync(), caddy.StartAsync());
            var endereco = $"https://127.0.0.1:{caddy.GetMappedPublicPort(4211)}";
            await using var api = new ContainerBuilder(imagem).WithNetwork(keycloak.Rede).WithNetworkAliases("api").WithPortBinding(8080, true)
                .WithEnvironment(new Dictionary<string, string>
                {
                    ["ConnectionStrings__Hortiva"] = "Host=banco-do-wifi;Database=hortiva;Username=hortiva;Password=hortiva", ["Banco__AplicarMigracoesAoIniciar"] = "true",
                    ["Login__Servidor"] = "http://keycloak:8080/sso/realms/hortiva", ["Login__Emissor"] = $"{KeycloakDoHortiva.Endereco}/sso/realms/hortiva",
                    ["Login__EmissorDoWifi"] = $"{endereco}/sso/realms/hortiva", ["ASPNETCORE_ENVIRONMENT"] = "Development",
                })
                .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(8080).ForPath("/api/health"))).Build();
            await api.StartAsync();

            var pagina = $"http://127.0.0.1:{caddy.GetMappedPublicPort(4212)}";
            using var semCertificado = new HttpClient();
            Assert.Contains("https://127.0.0.1:4211", await semCertificado.GetStringAsync(pagina));
            await Assert.ThrowsAsync<HttpRequestException>(() => semCertificado.GetAsync(endereco));
            // O que a página entrega é o certificado, nunca a chave.
            var autoridade = X509CertificateLoader.LoadCertificate(await semCertificado.GetByteArrayAsync($"{pagina}/hortiva.crt"));
            Assert.DoesNotContain("PRIVATE", await semCertificado.GetStringAsync($"{pagina}/hortiva.key"));

            var politica = new X509ChainPolicy { TrustMode = X509ChainTrustMode.CustomRootTrust, RevocationMode = X509RevocationMode.NoCheck };
            politica.CustomTrustStore.Add(autoridade);
            using var aparelho = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false, SslOptions = { CertificateChainPolicy = politica } });
            Assert.Equal("app-do-hortiva", await aparelho.GetStringAsync($"{endereco}/configuracoes"));
            Assert.Equal(HttpStatusCode.Unauthorized, (await aparelho.GetAsync($"{endereco}/api/projetos")).StatusCode);
            foreach (var fechado in new[] { "/api/mcp", "/API/mcp", "/api/%6dcp", "/sso/admin/", "/sso/realms/master/", "/sso/realms/hortiva/../master/", "/sso/realms/hortiva/%2e%2e/master/", "/sso/realms;a=1/master/", "/sso/realms/hortiva/protocol/openid-connect/..;/..;/..;/master/", "/sso/resources/..%3b/admin/", "/sso/realms/hortiva/account/", "/sso/metrics" })
            {
                var pedido = new HttpRequestMessage(HttpMethod.Get, new Uri(endereco + fechado, new UriCreationOptions { DangerousDisablePathAndQueryCanonicalization = true }));
                Assert.True((await aparelho.SendAsync(pedido)).StatusCode == HttpStatusCode.NotFound, fechado);
            }

            // Mesmo tentando se passar por outro endereço, o login só volta para onde o aparelho está.
            aparelho.DefaultRequestHeaders.Add("X-Forwarded-Host", "outro.exemplo.com.br");
            var tokenDaRede = await new NavegadorDoKeycloak(endereco, $"{endereco}/sso", aparelho).TokenAsync();
            foreach (var (origem, token) in new[] { (endereco, tokenDaRede), ($"http://127.0.0.1:{api.GetMappedPublicPort(8080)}", await new NavegadorDoKeycloak(keycloak).TokenAsync()) })
            {
                using var pedido = new HttpRequestMessage(HttpMethod.Get, $"{origem}/api/projetos") { Headers = { Authorization = new AuthenticationHeaderValue("Bearer", token) } };
                Assert.Equal(HttpStatusCode.OK, (await aparelho.SendAsync(pedido)).StatusCode);
            }
            var fora = await aparelho.GetAsync($"{endereco}/sso/realms/hortiva/protocol/openid-connect/auth?client_id=hortiva-web&response_type=code&scope=openid&redirect_uri=https%3A%2F%2Foutro.exemplo.com.br%2F&code_challenge=x&code_challenge_method=S256");
            Assert.Equal(HttpStatusCode.BadRequest, fora.StatusCode);
        }
        finally
        {
            pasta.Delete(recursive: true);
        }
    }
}
