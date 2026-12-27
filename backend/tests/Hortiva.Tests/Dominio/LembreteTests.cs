using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Services;

namespace Hortiva.Tests.Dominio;

public class LembreteTests
{
    private static readonly DateTime Agora = new(2026, 12, 26, 12, 0, 0, DateTimeKind.Utc);

    private static Lembrete Novo() => Lembrete.Criar(Guid.NewGuid(), " Regar ", false, Agora.AddHours(1), Agora);

    [Fact]
    public void HoraDeBrasilia_IdaEVolta_UsaTresHorasAMenos()
    {
        var local = new DateTime(2027, 1, 10, 8, 0, 0);

        var utc = HoraDeBrasilia.ConverterLocal(local);

        Assert.Equal(new DateTime(2027, 1, 10, 11, 0, 0), utc);
        Assert.Equal(local, HoraDeBrasilia.ConverterUtc(utc));
    }

    [Fact]
    public void Criar_NoPassadoOuSemTexto_Recusa()
    {
        Assert.Throws<EntradaInvalidaException>(() => Lembrete.Criar(Guid.NewGuid(), "x", false, Agora, Agora));
        Assert.Throws<EntradaInvalidaException>(() => Lembrete.Criar(Guid.NewGuid(), " ", false, Agora.AddDays(1), Agora));
        Assert.Throws<EntradaInvalidaException>(() => Lembrete.Criar(Guid.NewGuid(), "x", false, Agora.AddYears(6), Agora));
        Assert.Equal("Regar", Novo().Texto);
    }

    [Fact]
    public void MarcarFalha_CincoVezes_EsperaCadaVezMaisEDesiste()
    {
        var lembrete = Novo();
        var esperas = new List<double>();
        for (var i = 0; i < Lembrete.MaximoDeTentativas; i++)
        {
            Assert.Equal(EnumEstadoDoLembrete.Agendado, lembrete.Estado);
            lembrete.Reservar(Agora);
            lembrete.MarcarFalha("Sem conexão.", Agora);
            esperas.Add((lembrete.ProximaTentativaEm - Agora).TotalMinutes);
        }

        Assert.Equal([5, 15, 60, 240, 240], esperas);
        Assert.Equal(EnumEstadoDoLembrete.Falhou, lembrete.Estado);
        Assert.Equal(Agora.AddHours(1), lembrete.Quando);

        lembrete.Reagendar(Agora);
        Assert.Equal((EnumEstadoDoLembrete.Agendado, 0), (lembrete.Estado, lembrete.Tentativas));
    }

    [Fact]
    public void Cancelar_EnviadoOuEnviando_Recusa()
    {
        var lembrete = Novo();
        lembrete.Reservar(Agora);
        Assert.Throws<OperacaoRecusadaException>(lembrete.Cancelar);
        lembrete.MarcarEnviado(Agora);
        Assert.Throws<OperacaoRecusadaException>(lembrete.Cancelar);
        Assert.Throws<OperacaoRecusadaException>(() => lembrete.Reagendar(Agora));
    }

    private static void Configurar(ConfiguracaoDeEmail c, string? servidor = "smtp.exemplo.com.br", int? porta = 587, bool segura = true,
        string? usuario = "eu@exemplo.com.br", string? senha = "cifrada", string? de = "eu@exemplo.com.br", string? nome = "Hortiva", string? para = "eu@exemplo.com.br") =>
        c.Configurar(servidor, porta, segura, usuario, senha, de, nome, para, Agora);

    [Fact]
    public void ConfigurarEmail_SemSenhaNova_MantemSoNaMesmaConta()
    {
        var c = new ConfiguracaoDeEmail();
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, senha: null));
        Configurar(c);

        Configurar(c, senha: null, nome: "Outro nome");
        Assert.Equal("cifrada", c.SenhaCifrada);

        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, senha: null, servidor: "smtp.outro.com"));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, senha: null, porta: 465));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, senha: null, usuario: "outro@exemplo.com.br"));
        Assert.Equal("smtp.exemplo.com.br", c.Servidor);
    }

    [Fact]
    public void ConfigurarEmail_DadosInvalidos_Recusa()
    {
        var c = new ConfiguracaoDeEmail();
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, servidor: "https://smtp.exemplo.com"));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, porta: 0));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, porta: null));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, segura: false));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, de: "sem-arroba"));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, para: "a@b.com, c@d.com"));
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, nome: "Nome\r\nBcc: x@y.com"));
    }
}
