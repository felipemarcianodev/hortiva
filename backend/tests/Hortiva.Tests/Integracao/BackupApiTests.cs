using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Hortiva.Application.Services;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class BackupApiTests : IAsyncLifetime
{
    private const string Url = "/api/configuracoes/backup";
    private static readonly string Senha = new('s', 40);

    private sealed class FerramentasFalsas : IFerramentasDeBackup
    {
        public string? Falha { get; set; }
        public DestinoDoBackup? Destino { get; private set; }

        public void DescartarSobras() { }

        public Task VerificarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default)
        {
            Destino = destino;
            return Falha is null ? Task.CompletedTask : throw new FalhaNoBackupException(Falha);
        }

        public Task<ResumoDaCopia> CopiarAsync(DestinoDoBackup destino, CancellationToken cancellationToken = default) =>
            Task.FromResult(new ResumoDaCopia("copia-1", 10, 20));
    }

    private readonly FerramentasFalsas _ferramentas = new();
    private readonly HortivaApiFactory _factory;
    private readonly WebApplicationFactory<Program> _api;
    private readonly HttpClient _cliente;

    public BackupApiTests(HortivaApiFactory factory)
    {
        _factory = factory;
        _api = factory.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.Replace(ServiceDescriptor.Singleton<IFerramentasDeBackup>(_ferramentas))));
        _cliente = _api.CreateClient();
    }

    public async Task InitializeAsync()
    {
        using var escopo = _api.Services.CriarEscopoDeSistema();
        var contexto = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();
        await contexto.ConfiguracoesDeBackup.ExecuteDeleteAsync();
        await contexto.ExecucoesDeBackup.ExecuteDeleteAsync();
    }

    public Task DisposeAsync()
    {
        _api.Dispose();
        return Task.CompletedTask;
    }

    private static object Corpo(string? chave = "segredo-da-chave", string? senha = null, bool ligado = false) => new
    {
        ligado, horario = "20:00", endereco = "s3.us-west-004.backblazeb2.com", bucket = "hortiva-copias", chaveId = "004abc", chave, senha = senha ?? Senha, senhaGuardada = true,
    };

    private async Task CicloAsync()
    {
        using var escopo = _api.Services.CreateScope();
        await escopo.ServiceProvider.GetRequiredService<IExecucaoBackupAppService>().ExecutarPendenteAsync();
    }

    [Fact]
    public async Task Salvar_ChaveESenha_NuncaVoltamENaoFicamAbertasNoBanco()
    {
        var resposta = await _cliente.PutAsJsonAsync(Url, Corpo());

        var texto = await resposta.Content.ReadAsStringAsync() + await _cliente.GetStringAsync(Url);
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.DoesNotContain("segredo-da-chave", texto);
        Assert.DoesNotContain(Senha, texto);
        using var escopo = _api.Services.CriarEscopoDeSistema();
        var salva = await escopo.ServiceProvider.GetRequiredService<HortivaDbContext>().ConfiguracoesDeBackup.SingleAsync();
        Assert.DoesNotContain("segredo", salva.ChaveCifrada);
        Assert.NotEqual(Senha, salva.SenhaCifrada);
    }

    [Fact]
    public async Task Executar_PedidoManual_CopiaUmaVezERegistraOResultado()
    {
        await _cliente.PutAsJsonAsync(Url, Corpo());
        Assert.Equal(HttpStatusCode.OK, (await _cliente.PostAsync($"{Url}/executar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await _cliente.PostAsync($"{Url}/executar", null)).StatusCode);

        await CicloAsync();
        await CicloAsync();

        var estado = (await _cliente.GetFromJsonAsync<JsonNode>(Url))!;
        var unica = Assert.Single(estado["execucoes"]!.AsArray())!;
        Assert.Equal(3, (int)unica["estado"]!);
        Assert.Equal("copia-1", (string?)unica["copiaId"]);
        Assert.False((bool)estado["emAndamento"]!);
        Assert.Equal("segredo-da-chave", _ferramentas.Destino!.Chave);
    }

    [Fact]
    public async Task Agendado_Ligado_SaiUmaVezPorHorarioEAFalhaApareceNaTela()
    {
        _ferramentas.Falha = "O Backblaze não respondeu.";
        await _cliente.PutAsJsonAsync(Url, Corpo(ligado: true));

        await CicloAsync();
        await CicloAsync();

        var execucao = Assert.Single((await _cliente.GetFromJsonAsync<JsonNode>(Url))!["execucoes"]!.AsArray())!;
        Assert.Equal((1, 4, "O Backblaze não respondeu."), ((int)execucao["origem"]!, (int)execucao["estado"]!, (string)execucao["motivo"]!));
    }

    [Fact]
    public async Task Interrompida_ViraFalhaELiberaUmNovoPedido()
    {
        await _cliente.PutAsJsonAsync(Url, Corpo());
        using (var escopo = _api.Services.CriarEscopoDeSistema())
        {
            var contexto = escopo.ServiceProvider.GetRequiredService<HortivaDbContext>();
            var parada = ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Manual, DateTime.UtcNow);
            parada.Comecar();
            contexto.Add(parada);
            await contexto.SaveChangesAsync();
            await escopo.ServiceProvider.GetRequiredService<IExecucaoBackupAppService>().MarcarInterrompidasAsync();
        }

        Assert.Equal(4, (int)(await _cliente.GetFromJsonAsync<JsonNode>(Url))!["execucoes"]![0]!["estado"]!);
        Assert.Equal(HttpStatusCode.OK, (await _cliente.PostAsync($"{Url}/executar", null)).StatusCode);
    }

    [Fact]
    public async Task Teste_SemConfiguracaoOuComFalha_Retorna409ComOMotivo()
    {
        Assert.Equal(HttpStatusCode.Conflict, (await _cliente.PostAsync($"{Url}/teste", null)).StatusCode);
        await _cliente.PutAsJsonAsync(Url, Corpo());
        _ferramentas.Falha = "A chave pode apagar.";

        var resposta = await _cliente.PostAsync($"{Url}/teste", null);

        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
        Assert.Contains("A chave pode apagar.", (string?)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["mensagem"]);
    }

    [Fact]
    public async Task Rotas_SemOPapelDeAdministrador_Retornam403()
    {
        var outro = _factory.ClienteCom(HortivaApiFactory.CriarToken(Guid.NewGuid().ToString(), []));

        Assert.Equal(HttpStatusCode.Forbidden, (await outro.GetAsync(Url)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await outro.PostAsync($"{Url}/executar", null)).StatusCode);
    }
}
