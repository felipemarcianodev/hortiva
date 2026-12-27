using FluentValidation;
using Hortiva.Application.Dtos;

namespace Hortiva.Tests.Arquitetura;

/// <summary>Cobra a ADR-013: toda entrada da API passa por um validador do FluentValidation antes de chegar ao domínio.</summary>
public class ValidadoresDasRequisicoesTests
{
    private static readonly Type[] Tipos = typeof(CriarProjetoRequest).Assembly.GetTypes();

    public static TheoryData<string> Requisicoes => new(Tipos.Where(t => t.Name.EndsWith("Request", StringComparison.Ordinal)).Select(t => t.Name));

    [Theory]
    [MemberData(nameof(Requisicoes))]
    public void Requisicao_DaApplication_TemValidador(string nome)
    {
        var requisicao = Tipos.Single(t => t.Name == nome);
        var contrato = typeof(IValidator<>).MakeGenericType(requisicao);

        Assert.True(Tipos.Any(t => t is { IsClass: true, IsAbstract: false } && contrato.IsAssignableFrom(t)), $"{nome} não tem validador em Validators.");
    }
}
