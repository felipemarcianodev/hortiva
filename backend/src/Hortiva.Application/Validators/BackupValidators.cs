using FluentValidation;
using Hortiva.Application.Adapters;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;

namespace Hortiva.Application.Validators;

/// <summary>Os segredos são conferidos aqui porque a entidade só os recebe cifrados. O resto do destino é regra da entidade.</summary>
public sealed class SalvarBackupValidator : ValidadorRequisicao<SalvarBackupRequest>
{
    public SalvarBackupValidator() =>
        RuleFor(r => r).Custom((r, contexto) =>
        {
            var erro = ConfiguracaoDeBackup.ApontarErroSegredos(BackupAdapter.LimparSegredo(r.Chave), BackupAdapter.LimparSegredo(r.Senha), r.SenhaGuardada);
            if (erro is not null) contexto.AddFailure(erro);
        });
}
