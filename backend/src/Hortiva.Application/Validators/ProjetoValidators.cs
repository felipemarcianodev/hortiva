using System.Text.Json;
using FluentValidation;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Validators;

internal static class RegrasProjeto
{
    public static void ExigirNome<T>(this IRuleBuilder<T, string?> regra) =>
        regra.NotEmpty().WithMessage("O nome do projeto é obrigatório.")
            .Must(nome => nome!.Trim().Length <= Projeto.TamanhoMaximoDoNome)
            .WithMessage($"O nome do projeto deve ter até {Projeto.TamanhoMaximoDoNome} caracteres.");

    public static void ExigirDados<T>(this IRuleBuilder<T, JsonElement> regra) =>
        regra.Must(dados => dados.ValueKind == JsonValueKind.Object).WithMessage("Os dados do projeto devem ser um objeto JSON.");
}

public sealed class CriarProjetoValidator : ValidadorRequisicao<CriarProjetoRequest>
{
    public CriarProjetoValidator()
    {
        RuleFor(r => r.Nome).ExigirNome();
        RuleFor(r => r.Dados).ExigirDados();
    }
}

public sealed class CriarIdeiaValidator : ValidadorRequisicao<CriarIdeiaRequest>
{
    public CriarIdeiaValidator() => RuleFor(r => r.Nome).ExigirNome();
}

public sealed class SalvarProjetoValidator : ValidadorRequisicao<SalvarProjetoRequest>
{
    public SalvarProjetoValidator()
    {
        RuleFor(r => r.Nome).ExigirNome();
        RuleFor(r => r.Dados).ExigirDados();
        RuleFor(r => r.Versao).NotNull().WithMessage("A versão do projeto é obrigatória.");
    }
}

/// <summary>O nome é opcional, e a forma dos dados é conferida pelo domínio, que responde com o erro de contrato.</summary>
public sealed class ImportarProjetoValidator : ValidadorRequisicao<ImportarProjetoRequest>
{
    public ImportarProjetoValidator()
    {
        RuleFor(r => r.Dados).Must(dados => dados.ValueKind != JsonValueKind.Undefined).WithMessage("Os dados do projeto são obrigatórios.");
        RuleFor(r => r.Nome).Must(nome => (nome?.Trim().Length ?? 0) <= Projeto.TamanhoMaximoDoNome)
            .WithMessage($"O nome do projeto deve ter até {Projeto.TamanhoMaximoDoNome} caracteres.");
    }
}

public sealed class RestaurarVersaoValidator : ValidadorRequisicao<RestaurarVersaoRequest>
{
    public RestaurarVersaoValidator() => RuleFor(r => r.Versao).NotNull().WithMessage("A versão atual do projeto é obrigatória.");
}
