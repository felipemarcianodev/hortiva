using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Validators;

public sealed class RenomearLojaValidator : ValidadorRequisicao<RenomearLojaRequest>
{
    public RenomearLojaValidator() =>
        RuleFor(r => r.Nome)
            .Must(nome => Loja.NormalizarNome(nome) is not null)
            .WithMessage($"O nome da loja deve ter de 1 a {Loja.TamanhoMaximoDoNome} caracteres.");
}

public sealed class ConsultarPrecosValidator : ValidadorRequisicao<ConsultarPrecosRequest>
{
    public const int MaximoDeChaves = 5000;

    public ConsultarPrecosValidator()
    {
        RuleFor(r => r.Chaves).NotNull().WithMessage("A lista de chaves é obrigatória.");
        RuleFor(r => r.Chaves)
            .Must(chaves => chaves!.Length <= MaximoDeChaves)
            .WithMessage($"A consulta aceita até {MaximoDeChaves} chaves.");
        RuleFor(r => r.Chaves)
            .Must(chaves => chaves!.All(ItemCatalogo.VerificarChave))
            .WithMessage($"Cada chave deve ter de 1 a {ItemCatalogo.TamanhoMaximoDaChave} caracteres.");
    }
}

public sealed class DefinirPrecoValidator : ValidadorRequisicao<DefinirPrecoRequest>
{
    public DefinirPrecoValidator()
    {
        RuleFor(r => r.Chave)
            .Must(ItemCatalogo.VerificarChave)
            .WithMessage($"A chave do item deve ter de 1 a {ItemCatalogo.TamanhoMaximoDaChave} caracteres.");
        RuleFor(r => r.Nome)
            .Must(nome => nome?.Trim().Length is >= 1 and <= ItemCatalogo.TamanhoMaximoDoNome)
            .WithMessage($"O nome do item deve ter de 1 a {ItemCatalogo.TamanhoMaximoDoNome} caracteres.");
        RuleFor(r => r.Unidade)
            .Must(unidade => (unidade?.Trim().Length ?? 0) <= ItemCatalogo.TamanhoMaximoDaUnidade)
            .WithMessage($"A unidade deve ter até {ItemCatalogo.TamanhoMaximoDaUnidade} caracteres.");
        RuleFor(r => r.LojaId).NotNull().WithMessage("A loja é obrigatória.");
        RuleFor(r => r.Valor)
            .Must(valor => PrecoAdapter.VerificarAusencia(valor) || PrecoAdapter.ConverterValor(valor) is not null)
            .WithMessage("O valor deve ser um número maior que zero.");
    }
}

public sealed class ImportarPrecosValidator : ValidadorRequisicao<ImportarPrecosRequest>
{
    public ImportarPrecosValidator() =>
        RuleFor(r => r)
            .Must(r => CotacaoAdapter.ConverterCotacao(r.Stores, r.Prices) is not null)
            .WithMessage($"Os campos 'stores' (lista de nomes) e 'prices' (chave para lista de valores, até {CotacaoImportada.MaximoDeItens} itens) estão em formato inválido.");
}
