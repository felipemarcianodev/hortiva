using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Testcontainers.PostgreSql;

namespace Hortiva.Tests.Integracao;

/// <summary>
/// A prova do backup, com a imagem de verdade da API: entra pelo Keycloak, cria um projeto, manda a cópia para um S3 local, restaura
/// num PostgreSQL vazio com o script da imagem e sobe outra API em cima dele.
/// </summary>
public class BackupRestauradoTests(KeycloakDoHortiva keycloak) : IClassFixture<KeycloakDoHortiva>
{
    private const string Url = "/api/configuracoes/backup";
    private static readonly string Senha = new('s', 40);

    [Fact]
    public async Task Copia_RestauradaNumBancoVazio_TrazProjetoCadernoLoginEChaves()
    {
        var pasta = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(pasta!.FullName, "backend", "restaurar.sh"))) pasta = pasta.Parent;
        await using var imagem = new ImageFromDockerfileBuilder()
            .WithDockerfileDirectory(Path.Combine(pasta.FullName, "backend")).WithDockerfile("src/Hortiva.API/Dockerfile").Build();
        await imagem.CreateAsync();

        await using var s3 = new ContainerBuilder("versity/versitygw:v1.11.0").WithNetwork(keycloak.Rede).WithNetworkAliases("s3")
            .WithEntrypoint("sh", "-c").WithCommand("mkdir -p /s/hortiva-copias && exec versitygw --access chave001 --secret segredo-da-chave --port :7070 posix /s")
            .WithPortBinding(7070, true).WithWaitStrategy(Wait.ForUnixContainer().UntilExternalTcpPortIsAvailable(7070)).Build();
        await using var vazio = new PostgreSqlBuilder("postgres:16-alpine").WithDatabase("hortiva").WithUsername("hortiva").WithPassword("hortiva")
            .WithNetwork(keycloak.Rede).WithNetworkAliases("vazio").Build();
        await Task.WhenAll(s3.StartAsync(), vazio.StartAsync());

        IContainer Api(string banco) => new ContainerBuilder(imagem).WithNetwork(keycloak.Rede).WithPortBinding(8080, true)
            .WithEnvironment(new Dictionary<string, string>
            {
                ["ConnectionStrings__Hortiva"] = $"Host={banco};Database=hortiva;Username=hortiva;Password=hortiva", ["Banco__AplicarMigracoesAoIniciar"] = "true",
                ["Login__Servidor"] = "http://keycloak:8080/sso/realms/hortiva", ["Login__Emissor"] = $"{KeycloakDoHortiva.Endereco}/sso/realms/hortiva",
                ["Segredos__PastaDasChaves"] = "/chaves", ["Backup__BancoDoLogin"] = "keycloak", ["Backup__EnderecoDeTeste"] = "http://s3:7070",
                ["PGHOST"] = banco, ["PGUSER"] = "hortiva", ["PGPASSWORD"] = "hortiva",
            })
            .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(8080).ForPath("/api/health").WithMethod(HttpMethod.Get))).Build();

        var token = await new NavegadorDoKeycloak(keycloak).TokenAsync();
        HttpClient Cliente(IContainer api) => new()
        {
            BaseAddress = new Uri($"http://localhost:{api.GetMappedPublicPort(8080)}"), DefaultRequestHeaders = { Authorization = new AuthenticationHeaderValue("Bearer", token) },
        };

        await using var origem = Api("postgres");
        await origem.StartAsync();
        var antes = Cliente(origem);
        var projeto = (await (await antes.PostAsJsonAsync("/api/projetos/ideias", new { nome = "Horta que volta" })).Content.ReadFromJsonAsync<JsonNode>())!;
        var registros = $"/api/projetos/{projeto["id"]}/caderno/registros";
        Assert.Equal(HttpStatusCode.OK, (await antes.PostAsJsonAsync(registros, new { tipo = 1, texto = "Anotação que volta" })).StatusCode);

        var salvo = await antes.PutAsJsonAsync(Url, new
        {
            ligado = false, horario = "20:00", endereco = "http://s3:7070", bucket = "hortiva-copias", chaveId = "chave001", chave = "segredo-da-chave", senha = Senha, senhaGuardada = true,
        });
        Assert.True(salvo.IsSuccessStatusCode, await salvo.Content.ReadAsStringAsync());
        var teste = await antes.PostAsync($"{Url}/teste", null);
        Assert.True(teste.IsSuccessStatusCode, await teste.Content.ReadAsStringAsync());
        await antes.PostAsync($"{Url}/executar", null);
        JsonNode estado;
        var limite = DateTime.UtcNow.AddMinutes(1);
        do
        {
            await Task.Delay(1000);
            estado = (await antes.GetFromJsonAsync<JsonNode>(Url))!;
        }
        while ((bool)estado["emAndamento"]! && DateTime.UtcNow < limite);
        Assert.True((int)estado["execucoes"]![0]!["estado"]! == 3, estado.ToJsonString());
        Assert.NotEqual(0, (await origem.ExecAsync(["test", "-e", "/tmp/hortiva-backup"])).ExitCode);

        // Uma cópia da imagem parada no shell: restaura antes de a API existir em cima do banco novo.
        await using var destino = new ContainerBuilder(imagem).WithNetwork(keycloak.Rede).WithEntrypoint("sleep", "600")
            .WithEnvironment(new Dictionary<string, string>
            {
                ["PGHOST"] = "vazio", ["PGUSER"] = "hortiva", ["PGPASSWORD"] = "hortiva", ["BACKUP_ENDERECO"] = "http://s3:7070", ["BACKUP_BUCKET"] = "hortiva-copias",
                ["BACKUP_CHAVE_ID"] = "chave001", ["BACKUP_CHAVE"] = "segredo-da-chave", ["BACKUP_SENHA"] = Senha,
            }).Build();
        await destino.StartAsync();
        var restauracao = await destino.ExecAsync(["bash", "restaurar.sh"]);
        Assert.True(restauracao.ExitCode == 0, restauracao.Stdout + restauracao.Stderr);
        Assert.Contains("1 projeto(s) e 1 registro(s)", restauracao.Stdout);
        Assert.Contains("key-", (await destino.ExecAsync(["ls", "/chaves"])).Stdout);
        var deNovo = await destino.ExecAsync(["bash", "restaurar.sh"]);
        Assert.Equal(1, deNovo.ExitCode);
        Assert.Contains("já tem dados", deNovo.Stdout);
        var usuarios = await vazio.ExecAsync(["psql", "-U", "hortiva", "-d", "keycloak", "-tAc", "SELECT id FROM user_entity WHERE username = 'pessoa'"]);
        Assert.Equal(HortivaApiFactory.IdDoDono.ToString(), usuarios.Stdout.Trim());

        await using var nova = Api("vazio");
        await nova.StartAsync();
        var caderno = await Cliente(nova).GetStringAsync($"/api/projetos/{projeto["id"]}/caderno");
        Assert.Contains("Horta que volta", caderno);
        Assert.Contains("Anotação que volta", JsonNode.Parse(caderno)!["registros"]![0]!["texto"]!.GetValue<string>());
    }
}
