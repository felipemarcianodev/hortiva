using System.Net;
using System.Text.Json;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hortiva.Tests.Integracao;

[Collection(ColecaoDaApi.Nome)]
public class HealthTests(HortivaApiFactory factory)
{
    [Fact]
    public async Task GetHealth_BancoNoAr_Retorna200ComBancoHealthy()
    {
        var resposta = await factory.CreateClient().GetAsync("/api/health");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        using var json = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync());
        Assert.Equal("Healthy", json.RootElement.GetProperty("status").GetString());
        Assert.Equal("Healthy", json.RootElement.GetProperty("verificacoes").GetProperty("banco").GetString());
    }

    [Fact]
    public async Task Migrations_AoIniciar_CriamTabelaProjetosComDadosEmJsonb()
    {
        using var scope = factory.Services.CriarEscopoDeSistema();
        var contexto = scope.ServiceProvider.GetRequiredService<HortivaDbContext>();

        var tipo = await contexto.Database
            .SqlQuery<string>($"SELECT data_type AS \"Value\" FROM information_schema.columns WHERE table_name = 'projetos' AND column_name = 'dados'")
            .SingleAsync();

        Assert.Equal("jsonb", tipo);
    }
}
