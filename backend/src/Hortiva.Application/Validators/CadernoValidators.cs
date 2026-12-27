using FluentValidation;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Validators;

internal static class RegrasCaderno
{
    /// <summary>Usa a regra e a mensagem do domínio, para o limite existir num lugar só.</summary>
    public static void ConferirTexto<T>(this IRuleBuilder<T, string?> regra, int maximo, string campo, bool obrigatorio = false) =>
        regra.Custom((texto, contexto) =>
        {
            if (TextoDoCaderno.ApontarErro(texto, maximo, campo, obrigatorio) is { } erro) contexto.AddFailure(erro);
        });
}

public sealed class MudarSituacaoValidator : ValidadorRequisicao<MudarSituacaoRequest>
{
    public MudarSituacaoValidator() => RuleFor(r => r.Situacao).NotNull().WithMessage("A situação é obrigatória.");
}

public sealed class DefinirProximoPassoValidator : ValidadorRequisicao<DefinirProximoPassoRequest>
{
    public DefinirProximoPassoValidator() => RuleFor(r => r.Texto).ConferirTexto(Caderno.TamanhoMaximoDoPasso, "Próximo passo");
}

public sealed class AcrescentarRegistroValidator : ValidadorRequisicao<AcrescentarRegistroRequest>
{
    public AcrescentarRegistroValidator()
    {
        RuleFor(r => r.Tipo)
            .Must(tipo => tipo is EnumTipoRegistro.Anotacao or EnumTipoRegistro.Decisao or EnumTipoRegistro.Link)
            .WithMessage("O tipo do registro deve ser anotação, decisão ou link.");
        When(r => r.Tipo == EnumTipoRegistro.Anotacao, () =>
            RuleFor(r => r.Texto).ConferirTexto(RegistroDoCaderno.TamanhoMaximoDoTexto, "Anotação", obrigatorio: true));
        When(r => r.Tipo == EnumTipoRegistro.Decisao, () =>
        {
            RuleFor(r => r.Texto).ConferirTexto(RegistroDoCaderno.TamanhoMaximoDoTexto, "Decisão", obrigatorio: true);
            RuleFor(r => r.Motivo).ConferirTexto(RegistroDoCaderno.TamanhoMaximoDoMotivo, "Motivo da decisão", obrigatorio: true);
        });
        When(r => r.Tipo == EnumTipoRegistro.Link, () =>
            RuleFor(r => r.Url).ConferirTexto(RegistroDoCaderno.TamanhoMaximoDaUrl, "Link", obrigatorio: true));
    }
}
