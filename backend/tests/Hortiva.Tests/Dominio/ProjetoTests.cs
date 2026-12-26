using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Tests.Dominio;

public class ProjetoTests
{
    private static readonly DateTime Agora = new(2026, 12, 18, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Criar_DadosValidos_ComecaNaVersaoUmComDatasIguais()
    {
        var projeto = Projeto.Criar("  Estufa da varanda ", """{"cfg":{},"seq":0,"objs":[]}""", Agora, Guid.NewGuid());

        Assert.NotEqual(Guid.Empty, projeto.Id);
        Assert.Equal("Estufa da varanda", projeto.Nome);
        Assert.Equal(1, projeto.Versao);
        Assert.Equal(Agora, projeto.CriadoEm);
        Assert.Equal(Agora, projeto.AtualizadoEm);
    }

    [Theory]
    [InlineData("", "{}")]
    [InlineData("   ", "{}")]
    [InlineData("Estufa", "")]
    public void Criar_NomeOuDadosVazios_LancaArgumentException(string nome, string dados)
    {
        Assert.Throws<ArgumentException>(() => Projeto.Criar(nome, dados, Agora, Guid.NewGuid()));
    }

    private static Projeto NovoProjeto() => Projeto.Criar("Estufa", """{"cfg":{},"objs":[]}""", Agora, Guid.NewGuid());

    [Fact]
    public void Criar_NomeComMaisDe200Caracteres_LancaArgumentException()
    {
        Assert.Throws<ArgumentException>(() => Projeto.Criar(new string('a', 201), "{}", Agora, Guid.NewGuid()));
    }

    [Fact]
    public void Salvar_VersaoEsperadaIgualAAtual_AvancaVersaoEAtualizaCampos()
    {
        var projeto = NovoProjeto();
        var depois = Agora.AddMinutes(5);

        projeto.Salvar(" Novo nome ", """{"cfg":{},"objs":[1]}""", 1, depois);

        Assert.Equal(2, projeto.Versao);
        Assert.Equal("Novo nome", projeto.Nome);
        Assert.Equal("""{"cfg":{},"objs":[1]}""", projeto.Dados);
        Assert.Equal(depois, projeto.AtualizadoEm);
        Assert.Equal(Agora, projeto.CriadoEm);
    }

    [Fact]
    public void Salvar_VersaoEsperadaDiferente_LancaConflitoComVersaoAtualESemAlterarNada()
    {
        var projeto = NovoProjeto();

        var erro = Assert.Throws<ConflitoDeVersaoException>(() => projeto.Salvar("Outro", """{"x":1}""", 7, Agora.AddMinutes(1)));

        Assert.Equal(1, erro.VersaoAtual);
        Assert.Equal(1, projeto.Versao);
        Assert.Equal("Estufa", projeto.Nome);
        Assert.Equal("""{"cfg":{},"objs":[]}""", projeto.Dados);
    }

    [Fact]
    public void Restaurar_VersaoDoProprioProjeto_GeraNovaVersaoComOsDadosAntigos()
    {
        var projeto = NovoProjeto();
        var antiga = ProjetoVersao.Criar(projeto.Id, 1, projeto.Dados, Agora);
        projeto.Salvar("Estufa", """{"cfg":{},"objs":[1]}""", 1, Agora.AddMinutes(1));

        projeto.Restaurar(antiga, 2, Agora.AddMinutes(2));

        Assert.Equal(3, projeto.Versao);
        Assert.Equal("""{"cfg":{},"objs":[]}""", projeto.Dados);
    }

    [Fact]
    public void Restaurar_VersaoDeOutroProjeto_LancaNaoEncontrado()
    {
        var projeto = NovoProjeto();
        var alheia = ProjetoVersao.Criar(Guid.NewGuid(), 1, "{}", Agora);

        Assert.Throws<RecursoNaoEncontradoException>(() => projeto.Restaurar(alheia, 1, Agora));
    }

    [Fact]
    public void Restaurar_VersaoEsperadaDiferente_LancaConflito()
    {
        var projeto = NovoProjeto();
        var antiga = ProjetoVersao.Criar(projeto.Id, 1, projeto.Dados, Agora);

        var erro = Assert.Throws<ConflitoDeVersaoException>(() => projeto.Restaurar(antiga, 5, Agora));

        Assert.Equal(1, erro.VersaoAtual);
    }

    [Fact]
    public void Renomear_NomeValido_TrocaONomeSemMudarAVersao()
    {
        var projeto = NovoProjeto();

        projeto.Renomear("  Horta  ", Agora.AddHours(1));

        Assert.Equal("Horta", projeto.Nome);
        Assert.Equal(1, projeto.Versao);
        Assert.Equal(Agora.AddHours(1), projeto.AtualizadoEm);
    }

    [Fact]
    public void Renomear_NomeVazio_LancaArgumentException()
    {
        Assert.Throws<ArgumentException>(() => NovoProjeto().Renomear(" ", Agora));
    }
}
