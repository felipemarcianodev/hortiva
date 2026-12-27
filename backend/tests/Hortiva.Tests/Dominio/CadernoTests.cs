using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Tests.Dominio;

public class CadernoTests
{
    private static readonly DateTime Agora = new(2026, 12, 26, 12, 0, 0, DateTimeKind.Utc);
    private static readonly DateOnly Dia = new(2027, 1, 10);

    private static Caderno Novo() => Caderno.Criar(Guid.NewGuid(), EnumSituacaoProjeto.Ideia);

    [Fact]
    public void MudarSituacao_SituacaoNova_DevolveRegistroComOAnterior()
    {
        var caderno = Novo();

        var registro = caderno.MudarSituacao(EnumSituacaoProjeto.Ativo, new(EnumOrigemRegistro.Mcp, "Notebook"), Agora);

        Assert.Equal(EnumSituacaoProjeto.Ativo, caderno.Situacao);
        Assert.Equal(EnumSituacaoProjeto.Ideia, registro!.SituacaoAnterior);
        Assert.Equal(EnumOrigemRegistro.Mcp, registro.Origem);
        Assert.Equal("Notebook", registro.OrigemNome);
    }

    [Fact]
    public void MudarSituacao_MesmaSituacao_NaoGeraRegistro() =>
        Assert.Null(Novo().MudarSituacao(EnumSituacaoProjeto.Ideia, OrigemDoRegistro.Tela, Agora));

    [Fact]
    public void MudarSituacao_ForaDoEnum_Recusa() =>
        Assert.Throws<EntradaInvalidaException>(() => Novo().MudarSituacao((EnumSituacaoProjeto)9, OrigemDoRegistro.Tela, Agora));

    [Fact]
    public void DefinirProximoPasso_DataSemTexto_Recusa() =>
        Assert.Throws<EntradaInvalidaException>(() => Novo().DefinirProximoPasso(" ", Dia, OrigemDoRegistro.Tela, Agora));

    [Fact]
    public void Desfazer_ProximoPasso_VoltaTextoEDataAnteriores()
    {
        var caderno = Novo();
        caderno.DefinirProximoPasso("Medir a varanda", Dia, OrigemDoRegistro.Tela, Agora);
        var registro = caderno.DefinirProximoPasso(null, null, OrigemDoRegistro.Tela, Agora)!;
        Assert.Null(caderno.ProximoPasso);

        caderno.Desfazer(registro, false, Agora);

        Assert.Equal(new ProximoPasso("Medir a varanda", Dia), caderno.ProximoPasso);
        Assert.Equal(Agora, registro.DesfeitoEm);
    }

    [Fact]
    public void Desfazer_ComMudancaMaisNova_RecusaSemMudarNada()
    {
        var caderno = Novo();
        var antigo = caderno.MudarSituacao(EnumSituacaoProjeto.Ativo, OrigemDoRegistro.Tela, Agora)!;
        caderno.MudarSituacao(EnumSituacaoProjeto.Parado, OrigemDoRegistro.Tela, Agora);

        Assert.Throws<OperacaoRecusadaException>(() => caderno.Desfazer(antigo, true, Agora));

        Assert.Equal(EnumSituacaoProjeto.Parado, caderno.Situacao);
        Assert.Null(antigo.DesfeitoEm);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("file:///etc/passwd")]
    [InlineData("exemplo.com")]
    [InlineData("")]
    public void Link_EnderecoQueNaoEHttp_Recusa(string url) =>
        Assert.Throws<EntradaInvalidaException>(() => RegistroDoCaderno.CriarLink(Guid.NewGuid(), url, null, OrigemDoRegistro.Tela, Agora));

    [Fact]
    public void Decisao_SemMotivo_Recusa() =>
        Assert.Throws<EntradaInvalidaException>(() => RegistroDoCaderno.CriarDecisao(Guid.NewGuid(), "Usar pallet", " ", OrigemDoRegistro.Tela, Agora));

    [Fact]
    public void Anotacao_AcimaDoLimiteOuComCaractereNulo_Recusa()
    {
        Assert.Throws<EntradaInvalidaException>(() => RegistroDoCaderno.CriarAnotacao(Guid.NewGuid(), new string('a', 4001), OrigemDoRegistro.Tela, Agora));
        Assert.Throws<EntradaInvalidaException>(() => RegistroDoCaderno.CriarAnotacao(Guid.NewGuid(), "a\0b", OrigemDoRegistro.Tela, Agora));
    }
}
