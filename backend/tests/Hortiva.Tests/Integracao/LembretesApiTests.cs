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
public class LembretesApiTests : IAsyncLifetime
{
    private const string Senha = "senha-de-teste-123";

    private sealed class EnviadorFalso : IEnviadorDeEmail
    {
        public List<(ContaDeEmail Conta, MensagemDeEmail Mensagem)> Enviados { get; } = [];
        public Exception? Falha { get; set; }

        public Task EnviarAsync(ContaDeEmail conta, MensagemDeEmail mensagem, CancellationToken cancellationToken = default)
        {
            if (Falha is not null) throw Falha;
            Enviados.Add((conta, mensagem));
            return Task.CompletedTask;
        }
    }

    private readonly EnviadorFalso _enviador = new();
    private readonly WebApplicationFactory<Program> _api;
    private readonly HttpClient _cliente;

    public LembretesApiTests(HortivaApiFactory factory)
    {
        _api = factory.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.Replace(ServiceDescriptor.Singleton<IEnviadorDeEmail>(_enviador))));
        _cliente = _api.CreateClient();
    }

    public async Task InitializeAsync() => await NoBancoAsync(async c =>
    {
        await c.Lembretes.ExecuteDeleteAsync();
        await c.ConfiguracoesDeEmail.ExecuteDeleteAsync();
    });

    public Task DisposeAsync()
    {
        _api.Dispose();
        return Task.CompletedTask;
    }

    private async Task NoBancoAsync(Func<HortivaDbContext, Task> acao)
    {
        using var escopo = _api.Services.CriarEscopoDeSistema();
        await acao(escopo.ServiceProvider.GetRequiredService<HortivaDbContext>());
    }

    private async Task<int> CicloAsync()
    {
        using var escopo = _api.Services.CriarEscopoDeSistema();
        return await escopo.ServiceProvider.GetRequiredService<IEnvioLembretesAppService>().EnviarVencidosAsync();
    }

    private static object Email(string? senha = Senha, string servidor = "smtp.exemplo.com.br") => new
    {
        servidor, porta = 465, conexaoSegura = true, usuario = "eu@exemplo.com.br", senha,
        remetente = "eu@exemplo.com.br", nomeDoRemetente = "Hortiva", destinatario = "eu@exemplo.com.br",
    };

    private async Task ConfigurarEmailAsync() =>
        Assert.Equal(HttpStatusCode.OK, (await _cliente.PutAsJsonAsync("/api/configuracoes/email", Email())).StatusCode);

    private async Task<string> CriarProjetoAsync(string nome = "Horta <b>1</b>")
    {
        var resposta = await _cliente.PostAsJsonAsync("/api/projetos/ideias", new { nome });
        return (string)(await resposta.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
    }

    private Task<HttpResponseMessage> CriarAsync(string projeto, string? texto = "Regar", bool doPasso = false, string quando = "2028-01-10T08:00") =>
        _cliente.PostAsJsonAsync($"/api/projetos/{projeto}/lembretes", new { texto, doPasso, quando });

    private async Task<JsonNode> LerAsync(string projeto) => (await _cliente.GetFromJsonAsync<JsonNode>($"/api/projetos/{projeto}/lembretes"))!;

    private Task VencerAsync(TimeSpan ha) => NoBancoAsync(c => c.Lembretes.ExecuteUpdateAsync(s => s
        .SetProperty(l => l.Quando, DateTime.UtcNow - ha).SetProperty(l => l.ProximaTentativaEm, DateTime.UtcNow - ha)));

    [Fact]
    public async Task Email_Salvo_NuncaDevolveASenhaEGuardaCifrada()
    {
        await ConfigurarEmailAsync();

        var texto = await _cliente.GetStringAsync("/api/configuracoes/email");
        Assert.DoesNotContain(Senha, texto);
        Assert.True((bool)JsonNode.Parse(texto)!["temSenha"]!);
        await NoBancoAsync(async c => Assert.DoesNotContain(Senha, (await c.ConfiguracoesDeEmail.SingleAsync()).SenhaCifrada));

        Assert.Equal(HttpStatusCode.OK, (await _cliente.PutAsJsonAsync("/api/configuracoes/email", Email(senha: ""))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _cliente.PutAsJsonAsync("/api/configuracoes/email", Email(senha: "", servidor: "smtp.outro.com"))).StatusCode);
    }

    [Fact]
    public async Task Teste_UsaASenhaDecifradaEMostraOMotivoDaFalha()
    {
        Assert.Equal(HttpStatusCode.Conflict, (await _cliente.PostAsync("/api/configuracoes/email/teste", null)).StatusCode);
        await ConfigurarEmailAsync();

        Assert.Equal(HttpStatusCode.OK, (await _cliente.PostAsync("/api/configuracoes/email/teste", null)).StatusCode);
        Assert.Equal(Senha, _enviador.Enviados.Single().Conta.Senha);
        Assert.DoesNotContain(Senha, _enviador.Enviados.Single().Conta.ToString());

        _enviador.Falha = new FalhaNoEnvioException("O servidor recusou.");
        var falha = await _cliente.PostAsync("/api/configuracoes/email/teste", null);
        Assert.Contains("O servidor recusou.", await falha.Content.ReadAsStringAsync());

        await _cliente.DeleteAsync("/api/configuracoes/email");
        Assert.False((bool)(await _cliente.GetFromJsonAsync<JsonNode>("/api/configuracoes/email"))!["configurado"]!);
    }

    [Fact]
    public async Task Criar_HorarioDeBrasilia_GuardaEmUtc()
    {
        var projeto = await CriarProjetoAsync();

        Assert.Equal(HttpStatusCode.OK, (await CriarAsync(projeto)).StatusCode);

        var lista = await LerAsync(projeto);
        Assert.False((bool)lista["emailConfigurado"]!);
        Assert.Equal(new DateTime(2028, 1, 10, 11, 0, 0), lista["lembretes"]![0]!["quando"]!.GetValue<DateTime>().ToUniversalTime());
    }

    [Fact]
    public async Task Criar_PassadoSemHoraOuSemPasso_Recusa()
    {
        var projeto = await CriarProjetoAsync();

        Assert.Equal(HttpStatusCode.BadRequest, (await CriarAsync(projeto, quando: "2020-01-01T08:00")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await CriarAsync(projeto, quando: "amanhã")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await CriarAsync(projeto, doPasso: true)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await CriarAsync(Guid.NewGuid().ToString())).StatusCode);
    }

    [Fact]
    public async Task Ciclo_Vencido_EnviaUmaVezComADataOriginalEOTextoCodificado()
    {
        await ConfigurarEmailAsync();
        var projeto = await CriarProjetoAsync();
        await CriarAsync(projeto, "Ver <script>alert(1)</script>");
        Assert.Equal(0, await CicloAsync());
        await VencerAsync(TimeSpan.FromHours(3));

        Assert.Equal(1, await CicloAsync());
        Assert.Equal(0, await CicloAsync());

        var mensagem = _enviador.Enviados.Single().Mensagem;
        Assert.DoesNotContain("<script>", mensagem.Html);
        Assert.Contains("Horta &lt;b&gt;1", mensagem.Html);
        Assert.Contains("saiu depois da hora marcada", mensagem.Texto);
        Assert.Equal((int)EnumEstadoDoLembrete.Enviado, (int)(await LerAsync(projeto))["lembretes"]![0]!["estado"]!);
    }

    [Fact]
    public async Task Ciclo_SemEmailCadastrado_EsperaNaFilaSemGastarTentativa()
    {
        var projeto = await CriarProjetoAsync();
        await CriarAsync(projeto);
        await VencerAsync(TimeSpan.FromMinutes(1));
        Assert.Equal(0, await CicloAsync());

        await ConfigurarEmailAsync();

        Assert.Equal(1, await CicloAsync());
    }

    [Fact]
    public async Task Ciclo_ComFalha_MostraOMotivoEsperaEPodeTentarDeNovo()
    {
        await ConfigurarEmailAsync();
        var projeto = await CriarProjetoAsync();
        await CriarAsync(projeto);
        await VencerAsync(TimeSpan.FromMinutes(1));
        _enviador.Falha = new FalhaNoEnvioException("O servidor de e-mail recusou o usuário ou a senha.");

        await CicloAsync();
        var lembrete = (await LerAsync(projeto))["lembretes"]![0]!;
        Assert.Equal((int)EnumEstadoDoLembrete.Agendado, (int)lembrete["estado"]!);
        Assert.Contains("recusou o usuário", (string)lembrete["erro"]!);
        Assert.NotNull(lembrete["proximaTentativaEm"]);

        for (var i = 1; i < Lembrete.MaximoDeTentativas; i++) { await VencerAsync(TimeSpan.FromMinutes(1)); await CicloAsync(); }
        Assert.Equal((int)EnumEstadoDoLembrete.Falhou, (int)(await LerAsync(projeto))["lembretes"]![0]!["estado"]!);

        _enviador.Falha = null;
        await _cliente.PostAsync($"/api/projetos/{projeto}/lembretes/{(string)lembrete["id"]!}/tentar-de-novo", null);
        Assert.Equal(1, await CicloAsync());
    }

    [Fact]
    public async Task Ciclo_EnvioInterrompido_ViraFalhaSemRepetir()
    {
        await ConfigurarEmailAsync();
        var projeto = await CriarProjetoAsync();
        await CriarAsync(projeto);
        await VencerAsync(TimeSpan.FromMinutes(20));
        await NoBancoAsync(c => c.Lembretes.ExecuteUpdateAsync(s => s
            .SetProperty(l => l.Estado, EnumEstadoDoLembrete.Enviando).SetProperty(l => l.ReservadoEm, DateTime.UtcNow.AddMinutes(-10))));

        Assert.Equal(0, await CicloAsync());

        Assert.Empty(_enviador.Enviados);
        var lembrete = (await LerAsync(projeto))["lembretes"]![0]!;
        Assert.Equal((int)EnumEstadoDoLembrete.Falhou, (int)lembrete["estado"]!);
        Assert.Contains("interrompido", (string)lembrete["erro"]!);
    }

    [Theory]
    [InlineData("mudar")]
    [InlineData("concluir")]
    [InlineData("desfazer")]
    public async Task ProximoPasso_MudadoConcluidoOuDesfeito_CancelaSoOLembreteDele(string acao)
    {
        var projeto = await CriarProjetoAsync();
        var caderno = $"/api/projetos/{projeto}/caderno";
        await _cliente.PutAsJsonAsync($"{caderno}/proximo-passo", new { texto = "Medir a área" });
        await CriarAsync(projeto, doPasso: true, texto: null);
        await CriarAsync(projeto, "Do projeto", quando: "2028-02-01T08:00");

        if (acao == "mudar") await _cliente.PutAsJsonAsync($"{caderno}/proximo-passo", new { texto = "Comprar a terra" });
        else if (acao == "concluir") await _cliente.PutAsJsonAsync($"{caderno}/situacao", new { situacao = 4 });
        else
        {
            var registro = (string)(await _cliente.GetFromJsonAsync<JsonNode>(caderno))!["registros"]![0]!["id"]!;
            await _cliente.PostAsync($"{caderno}/registros/{registro}/desfazer", null);
        }

        var lista = (await LerAsync(projeto))["lembretes"]!.AsArray();
        Assert.Equal(["Do projeto", "Medir a área"], lista.Select(l => (string)l!["texto"]!));
        Assert.Equal([(int)EnumEstadoDoLembrete.Agendado, (int)EnumEstadoDoLembrete.Cancelado], lista.Select(l => (int)l!["estado"]!));
    }

    [Fact]
    public async Task Cancelar_Agendado_NaoSai()
    {
        await ConfigurarEmailAsync();
        var projeto = await CriarProjetoAsync();
        await CriarAsync(projeto);
        var id = (string)(await LerAsync(projeto))["lembretes"]![0]!["id"]!;

        Assert.Equal(HttpStatusCode.OK, (await _cliente.PostAsync($"/api/projetos/{projeto}/lembretes/{id}/cancelar", null)).StatusCode);
        await VencerAsync(TimeSpan.FromMinutes(1));

        Assert.Equal(0, await CicloAsync());
    }
}
