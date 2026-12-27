using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Validators;

/// <summary>O texto só é conferido no domínio: no lembrete do próximo passo, ele vem do passo.</summary>
public sealed class CriarLembreteValidator : ValidadorRequisicao<CriarLembreteRequest>
{
    public CriarLembreteValidator() =>
        RuleFor(r => r.Quando).Must(quando => LembreteAdapter.ConverterHora(quando) is not null).WithMessage("Informe a data e a hora do lembrete.");
}

/// <summary>A senha é conferida aqui porque a entidade só a recebe cifrada. O resto da conta é regra da entidade.</summary>
public sealed class SalvarEmailValidator : ValidadorRequisicao<SalvarEmailRequest>
{
    public SalvarEmailValidator() =>
        RuleFor(r => r.Senha).MaximumLength(ConfiguracaoDeEmail.TamanhoMaximoDaSenha)
            .WithMessage($"Senha: use até {ConfiguracaoDeEmail.TamanhoMaximoDaSenha} caracteres.");
}
