using FluentValidation;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Validators;

public sealed class SalvarPreferenciasValidator : ValidadorRequisicao<SalvarPreferenciasRequest>
{
    public SalvarPreferenciasValidator() =>
        RuleFor(r => r.Paleta).Must(p => p is { } paleta && Enum.IsDefined(paleta)).WithMessage(PreferenciasDoUsuario.MensagemPaletaInvalida);
}
