using FluentValidation;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Application.Validators;

/// <summary>Base dos validadores: para na primeira regra que falha, porque o contrato da API devolve uma mensagem só.</summary>
public abstract class ValidadorRequisicao<T> : AbstractValidator<T>
{
    protected ValidadorRequisicao()
    {
        ClassLevelCascadeMode = CascadeMode.Stop;
        RuleLevelCascadeMode = CascadeMode.Stop;
    }
}

internal static class ValidadorExtensions
{
    /// <summary>Devolve a requisição conferida ou lança <see cref="EntradaInvalidaException"/> com a primeira mensagem.</summary>
    public static T Exigir<T>(this IValidator<T> validador, T? requisicao, string mensagemAusente = "O corpo da requisição é obrigatório.")
        where T : class
    {
        if (requisicao is null) throw new EntradaInvalidaException(mensagemAusente);
        var validacao = validador.Validate(requisicao);
        return validacao.IsValid ? requisicao : throw new EntradaInvalidaException(validacao.Errors[0].ErrorMessage);
    }
}
