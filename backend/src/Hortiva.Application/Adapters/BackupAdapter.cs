using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class BackupAdapter
{
    /// <summary>A chave e a senha nunca voltam: a tela só sabe se existem e se ainda podem ser lidas.</summary>
    public static BackupDto ConverterBackup(
        ConfiguracaoDeBackup? c, bool temChave, bool temSenha, IReadOnlyList<ExecucaoDeBackup> execucoes, DateTime? ultimaCopia, DateTime agora) => new(
            c is not null, c?.Ligado ?? false, c?.Horario ?? ConfiguracaoDeBackup.HorarioPadrao, c?.Endereco, c?.Bucket, c?.ChaveId,
            temChave, temSenha, ultimaCopia,
            c is { Ligado: true } ? AgendaDoBackup.CalcularProximoHorario(agora, c.Horario) : null,
            c is not null && AgendaDoBackup.VerificarAtraso(agora, c, ultimaCopia),
            execucoes.Any(e => e.Ativa), execucoes.Select(ConverterExecucao).ToList());

    /// <summary>Chave e senha em branco viram nulo, que mantém as salvas.</summary>
    public static BackupInformado ConverterRequisicao(SalvarBackupRequest r, string? enderecoDeTeste) =>
        new(r.Ligado, r.Horario, r.Endereco, r.Bucket, r.ChaveId, LimparSegredo(r.Chave), LimparSegredo(r.Senha), r.SenhaGuardada, enderecoDeTeste);

    public static string? LimparSegredo(string? segredo) => string.IsNullOrWhiteSpace(segredo) ? null : segredo.Trim();

    private static ExecucaoDeBackupDto ConverterExecucao(ExecucaoDeBackup e) =>
        new(e.Id, e.Origem, e.Estado, e.CriadaEm, e.TerminadaEm, e.CopiaId, e.BytesNovos, e.BytesTotais, e.Motivo);
}
