using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Services;
using Hortiva.Infra.Data.Servicos;

namespace Hortiva.Tests.Dominio;

public class BackupTests
{
    // 20:00 em Brasília = 23:00 em UTC.
    private static readonly DateTime Agora = new(2027, 1, 10, 23, 30, 0, DateTimeKind.Utc);
    private const string Horario = "20:00";

    private static ExecucaoDeBackup Falha(DateTime em)
    {
        var e = ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Agendado, em);
        e.Falhar("x", em);
        return e;
    }

    private static ExecucaoDeBackup Sucesso(DateTime em)
    {
        var e = ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Manual, em);
        e.Concluir("abc", 1, 2, em);
        return e;
    }

    [Fact]
    public void Vencido_ComputadorDesligadoNoHorario_SaiNaVolta()
    {
        var volta = Agora.AddHours(10); // 09:30 do dia seguinte

        Assert.True(AgendaDoBackup.VerificarVencimento(volta, Horario, [Sucesso(Agora.AddDays(-1))]));
        Assert.False(AgendaDoBackup.VerificarVencimento(volta, Horario, [Sucesso(Agora)]));
        Assert.Equal(new DateTime(2027, 1, 11, 23, 0, 0), AgendaDoBackup.CalcularProximoHorario(volta, Horario));
    }

    [Fact]
    public void Vencido_DepoisDeFalha_EsperaUmaHoraEParaNaTerceira()
    {
        Assert.False(AgendaDoBackup.VerificarVencimento(Agora, Horario, [Falha(Agora.AddMinutes(-20))]));
        Assert.True(AgendaDoBackup.VerificarVencimento(Agora.AddHours(1), Horario, [Falha(Agora.AddMinutes(-20))]));
        Assert.False(AgendaDoBackup.VerificarVencimento(Agora.AddHours(5), Horario, [Falha(Agora), Falha(Agora.AddHours(1)), Falha(Agora.AddHours(2))]));
        Assert.True(AgendaDoBackup.VerificarVencimento(Agora.AddDays(1), Horario, [Falha(Agora), Falha(Agora.AddHours(1)), Falha(Agora.AddHours(2))]));
        Assert.False(AgendaDoBackup.VerificarVencimento(Agora, Horario, [ExecucaoDeBackup.Pedir(EnumOrigemDoBackup.Manual, Agora)]));
    }

    private static ConfiguracaoDeBackup Configurar(ConfiguracaoDeBackup c, string endereco = "s3.us-west-004.backblazeb2.com", string bucket = "hortiva-copias", string? chave = "cifrada")
    {
        c.Configurar(true, Horario, endereco, bucket, "004abc", chave, "cifrada", null, Agora);
        return c;
    }

    [Theory]
    [InlineData("https://s3.us-west-004.backblazeb2.com.outro.com")]
    [InlineData("http://s3.us-west-004.backblazeb2.com")]
    [InlineData("https://s3.us-west-004.backblazeb2.com/caminho")]
    [InlineData("http://localhost:7070")]
    public void Configurar_EnderecoQueNaoEDoBackblaze_Recusa(string endereco) =>
        Assert.Throws<EntradaInvalidaException>(() => Configurar(new(), endereco));

    [Fact]
    public void Configurar_TrocaDeDestinoSemAChave_Recusa()
    {
        var c = Configurar(new());

        Assert.Equal("https://s3.us-west-004.backblazeb2.com", c.Endereco);
        Assert.Throws<EntradaInvalidaException>(() => Configurar(c, bucket: "outro-bucket", chave: null));
        Configurar(c, chave: null);
        Assert.Equal("cifrada", c.ChaveCifrada);
    }

    [Fact]
    public void ApontarErroSegredos_SenhaCurtaOuNaoGuardada_DevolveOMotivo()
    {
        Assert.NotNull(ConfiguracaoDeBackup.ApontarErroSegredos(null, new string('a', 31), true));
        Assert.NotNull(ConfiguracaoDeBackup.ApontarErroSegredos(null, new string('a', 32), false));
        Assert.Null(ConfiguracaoDeBackup.ApontarErroSegredos("chave", new string('a', 32), true));
    }

    [Theory]
    [InlineData("""["listBuckets","listFiles","readFiles","writeFiles"]""", """[{"name":"copias"}]""", true)]
    [InlineData("""["writeFiles","deleteFiles"]""", """[{"name":"copias"}]""", false)]
    [InlineData("""["listBuckets","readFiles","writeFiles","readBucketRetentions"]""", """[{"name":"copias"}]""", true)]
    [InlineData("""["writeFiles","writeFileRetentions"]""", """[{"name":"copias"}]""", false)]
    [InlineData("""["writeFiles","listKeys"]""", """[{"name":"copias"}]""", false)]
    [InlineData("""["writeFiles"]""", """[{"name":"outro"}]""", false)]
    [InlineData("""["writeFiles"]""", """[{"name":"copias"},{"name":"outro"}]""", false)]
    [InlineData("""["writeFiles"]""", "null", false)]
    public void PermissoesDaChave_SoServeAQueNaoApagaENaoSaiDoBucket(string permissoes, string buckets, bool serve) =>
        Assert.Equal(serve, PermissoesDaChaveB2.ApontarProblema(
            "{\"apiInfo\":{\"storageApi\":{\"allowed\":{\"capabilities\":" + permissoes + ",\"buckets\":" + buckets + "}}}}", "copias") is null);

    [Fact]
    public void Resumir_SaidaDoRestic_LeOIdEOsTamanhos()
    {
        var r = FerramentasDeBackup.Resumir("""{"message_type":"summary","data_added":10,"total_bytes_processed":20,"snapshot_id":"abc"}""");

        Assert.Equal(("abc", 10L, 20L), (r!.CopiaId, r.BytesNovos, r.BytesTotais));
        Assert.Null(FerramentasDeBackup.Resumir("nada"));
    }
}
