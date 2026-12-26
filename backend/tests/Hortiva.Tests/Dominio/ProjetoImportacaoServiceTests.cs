using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Services;

namespace Hortiva.Tests.Dominio;

public class ProjetoImportacaoServiceTests
{
    private static readonly DateTime Agora = new(2026, 12, 18, 12, 0, 0, DateTimeKind.Utc);
    private const string Valido = """{"cfg":{"rw":300},"seq":1,"objs":[],"extra":true}""";

    [Fact]
    public void Importar_ContratoValidoSemNome_UsaONomePadrao()
    {
        var projeto = new ProjetoImportacaoService().Importar(null, Valido, Agora, Guid.NewGuid());

        Assert.Equal("Projeto importado", projeto.Nome);
        Assert.Equal(1, projeto.Versao);
        Assert.Equal(Valido, projeto.Dados);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Importar_NomeEmBranco_UsaONomePadrao(string nome)
    {
        Assert.Equal("Projeto importado", new ProjetoImportacaoService().Importar(nome, Valido, Agora, Guid.NewGuid()).Nome);
    }

    [Fact]
    public void Importar_NomeInformado_MantemONome()
    {
        Assert.Equal("Minha horta", new ProjetoImportacaoService().Importar("Minha horta", Valido, Agora, Guid.NewGuid()).Nome);
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("\"texto\"")]
    [InlineData("42")]
    [InlineData("null")]
    [InlineData("""{"cfg":{}}""")]
    [InlineData("""{"cfg":{},"objs":{}}""")]
    [InlineData("""{"objs":[]}""")]
    [InlineData("""{"cfg":[],"objs":[]}""")]
    [InlineData("""{"cfg":"x","objs":[]}""")]
    [InlineData("{ isto não é json")]
    public void Importar_ContratoInvalido_LancaContratoInvalido(string dados)
    {
        Assert.Throws<ContratoInvalidoException>(() => new ProjetoImportacaoService().Importar("x", dados, Agora, Guid.NewGuid()));
    }
}
