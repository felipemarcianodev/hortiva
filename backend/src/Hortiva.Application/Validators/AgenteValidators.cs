using FluentValidation;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Validators;

public sealed class CriarTokenValidator : ValidadorRequisicao<CriarTokenRequest>
{
    public CriarTokenValidator() =>
        RuleFor(r => r).Custom((r, contexto) =>
        {
            if (TokenDeAgente.ApontarErro(r.Nome, r.Escopo, r.ValidadeEmDias) is { } erro) contexto.AddFailure(erro);
        });
}
