using System.Reflection;
using System.Xml.Linq;

namespace Hortiva.Tests.Arquitetura;

/// <summary>
/// Cobra a tabela de dependências da ADR-002 lendo os .csproj do disco (referência declarada) e os
/// assemblies compilados (referência usada de fato).
/// </summary>
public class DependenciasEntreCamadasTests
{
    private static readonly Dictionary<string, string[]> Permitidas = new()
    {
        ["Hortiva.Domain"] = [],
        ["Hortiva.Application"] = ["Hortiva.Domain"],
        ["Hortiva.Infra.Data"] = ["Hortiva.Domain"],
        ["Hortiva.Infra.Ioc"] = ["Hortiva.Application", "Hortiva.Infra.Data"],
        ["Hortiva.API"] = ["Hortiva.Application", "Hortiva.Infra.Ioc"],
    };

    public static TheoryData<string> Projetos => new(Permitidas.Keys);

    [Theory]
    [MemberData(nameof(Projetos))]
    public void Csproj_ReferenciasDeProjeto_SoAsPermitidas(string projeto)
    {
        var csproj = Path.Combine(RaizDoBackend(), "src", projeto, $"{projeto}.csproj");
        var referencias = XDocument.Load(csproj)
            .Descendants("ProjectReference")
            .Select(r => Path.GetFileNameWithoutExtension(r.Attribute("Include")!.Value.Replace('\\', '/')))
            .ToArray();

        var proibidas = referencias.Except(Permitidas[projeto]).ToArray();

        Assert.True(proibidas.Length == 0, $"{projeto} referencia {string.Join(", ", proibidas)}, fora da ADR-002.");
    }

    [Theory]
    [MemberData(nameof(Projetos))]
    public void Assembly_ReferenciasHortiva_SoAsPermitidas(string projeto)
    {
        var usadas = Assembly.Load(projeto).GetReferencedAssemblies()
            .Select(a => a.Name!)
            .Where(n => n.StartsWith("Hortiva.", StringComparison.Ordinal))
            .ToArray();

        var proibidas = usadas.Except(Permitidas[projeto]).ToArray();

        Assert.True(proibidas.Length == 0, $"{projeto} usa {string.Join(", ", proibidas)}, fora da ADR-002.");
    }

    [Fact]
    public void Solution_TodoProjetoDeSrc_EstaNaTabelaDaAdr()
    {
        var projetos = Directory.GetDirectories(Path.Combine(RaizDoBackend(), "src")).Select(Path.GetFileName);

        Assert.Equal(Permitidas.Keys.Order(), projetos.Order()!);
    }

    private static string RaizDoBackend()
    {
        var pasta = new DirectoryInfo(AppContext.BaseDirectory);
        while (pasta is not null && !File.Exists(Path.Combine(pasta.FullName, "hortiva.slnx")))
            pasta = pasta.Parent;
        return pasta?.FullName ?? throw new InvalidOperationException("hortiva.slnx não encontrado.");
    }
}
