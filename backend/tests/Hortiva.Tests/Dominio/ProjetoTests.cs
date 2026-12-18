using Hortiva.Domain.Entities;

namespace Hortiva.Tests.Dominio;

public class ProjetoTests
{
    private static readonly DateTime Agora = new(2026, 12, 18, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Criar_DadosValidos_ComecaNaVersaoUmComDatasIguais()
    {
        var projeto = Projeto.Criar("  Estufa da varanda ", """{"cfg":{},"seq":0,"objs":[]}""", Agora);

        Assert.NotEqual(Guid.Empty, projeto.Id);
        Assert.Equal("Estufa da varanda", projeto.Nome);
        Assert.Equal(1, projeto.Versao);
        Assert.Equal(Agora, projeto.CriadoEm);
        Assert.Equal(Agora, projeto.AtualizadoEm);
        Assert.Null(projeto.DonoId);
    }

    [Theory]
    [InlineData("", "{}")]
    [InlineData("   ", "{}")]
    [InlineData("Estufa", "")]
    public void Criar_NomeOuDadosVazios_LancaArgumentException(string nome, string dados)
    {
        Assert.Throws<ArgumentException>(() => Projeto.Criar(nome, dados, Agora));
    }
}
