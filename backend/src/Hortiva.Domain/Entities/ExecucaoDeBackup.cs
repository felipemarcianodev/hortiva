using Hortiva.Domain.Enums;

namespace Hortiva.Domain.Entities;

/// <summary>Uma cópia pedida pela tela ou pelo horário, com o resultado.</summary>
public class ExecucaoDeBackup
{
    public const int TamanhoMaximoDoMotivo = 500;

    public Guid Id { get; private set; }
    public EnumOrigemDoBackup Origem { get; private set; }
    public EnumEstadoDoBackup Estado { get; private set; }
    public DateTime CriadaEm { get; private set; }
    public DateTime? TerminadaEm { get; private set; }
    public string? CopiaId { get; private set; }
    public long? BytesNovos { get; private set; }
    public long? BytesTotais { get; private set; }
    public string? Motivo { get; private set; }

    public bool Ativa => Estado is EnumEstadoDoBackup.NaFila or EnumEstadoDoBackup.EmAndamento;

    private ExecucaoDeBackup() { }

    public static ExecucaoDeBackup Pedir(EnumOrigemDoBackup origem, DateTime agoraUtc) =>
        new() { Id = Guid.NewGuid(), Origem = origem, Estado = EnumEstadoDoBackup.NaFila, CriadaEm = agoraUtc };

    public void Comecar() => Estado = EnumEstadoDoBackup.EmAndamento;

    public void Concluir(string copiaId, long bytesNovos, long bytesTotais, DateTime agoraUtc) =>
        (Estado, CopiaId, BytesNovos, BytesTotais, TerminadaEm) = (EnumEstadoDoBackup.Sucesso, copiaId, bytesNovos, bytesTotais, agoraUtc);

    public void Falhar(string motivo, DateTime agoraUtc) =>
        (Estado, Motivo, TerminadaEm) = (EnumEstadoDoBackup.Falha, motivo.Length > TamanhoMaximoDoMotivo ? motivo[..TamanhoMaximoDoMotivo] : motivo, agoraUtc);
}
