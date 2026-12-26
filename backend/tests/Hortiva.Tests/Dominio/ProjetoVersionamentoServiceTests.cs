using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Tests.Dominio;

public class ProjetoVersionamentoServiceTests
{
    private static readonly DateTime Agora = new(2026, 12, 18, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void GerarInstantaneo_ProjetoRecemCriado_CopiaVersaoUmEOsDados()
    {
        var projeto = Projeto.Criar("Estufa", """{"cfg":{},"objs":[]}""", Agora, Guid.NewGuid());

        var instantaneo = new ProjetoVersionamentoService().GerarInstantaneo(projeto, Agora.AddSeconds(1));

        Assert.NotEqual(Guid.Empty, instantaneo.Id);
        Assert.Equal(projeto.Id, instantaneo.ProjetoId);
        Assert.Equal(1, instantaneo.Versao);
        Assert.Equal(projeto.Dados, instantaneo.Dados);
        Assert.Equal(Agora.AddSeconds(1), instantaneo.CriadoEm);
    }

    [Fact]
    public void GerarInstantaneo_ProjetoSalvoDuasVezes_UsaAVersaoResultante()
    {
        var projeto = Projeto.Criar("Estufa", "{}", Agora, Guid.NewGuid());
        projeto.Salvar("Estufa", """{"a":1}""", 1, Agora);
        projeto.Salvar("Estufa", """{"a":2}""", 2, Agora);

        var instantaneo = new ProjetoVersionamentoService().GerarInstantaneo(projeto, Agora);

        Assert.Equal(3, instantaneo.Versao);
        Assert.Equal("""{"a":2}""", instantaneo.Dados);
    }
}
