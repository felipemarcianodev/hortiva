using Hortiva.Domain.Enums;

namespace Hortiva.Application.Dtos;

/// <summary>A chave e a senha nunca voltam: a tela só sabe se existem e se ainda podem ser lidas.</summary>
public sealed record BackupDto(
    bool Configurado, bool Ligado, string Horario, string? Endereco, string? Bucket, string? ChaveId, bool TemChave, bool TemSenha,
    DateTime? UltimaCopiaEm, DateTime? ProximaEm, bool Atrasado, bool EmAndamento, IReadOnlyList<ExecucaoDeBackupDto> Execucoes);

public sealed record ExecucaoDeBackupDto(
    Guid Id, EnumOrigemDoBackup Origem, EnumEstadoDoBackup Estado, DateTime CriadaEm, DateTime? TerminadaEm, string? CopiaId, long? BytesNovos,
    long? BytesTotais, string? Motivo);

/// <summary>Chave e senha vazias mantêm as salvas. Senha nova exige <paramref name="SenhaGuardada"/>.</summary>
public sealed record SalvarBackupRequest(
    bool Ligado, string? Horario, string? Endereco, string? Bucket, string? ChaveId, string? Chave, string? Senha, bool SenhaGuardada)
{
    // O ToString do record mostraria os segredos num log.
    public override string ToString() => nameof(SalvarBackupRequest);
}
