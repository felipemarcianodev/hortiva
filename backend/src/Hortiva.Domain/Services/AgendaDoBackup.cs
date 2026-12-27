using System.Globalization;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Domain.Services;

/// <summary>
/// Quando o backup agendado deve sair. Vale o último horário que já passou: se o computador estava desligado, a cópia sai na
/// volta. Falha tenta de novo depois de uma hora, até três vezes por horário.
/// </summary>
public static class AgendaDoBackup
{
    public const int TentativasPorHorario = 3;
    public static readonly TimeSpan EsperaDepoisDaFalha = TimeSpan.FromHours(1);
    public static readonly TimeSpan PrazoSemCopia = TimeSpan.FromHours(48);

    public static DateTime CalcularUltimoHorario(DateTime agoraUtc, string horario)
    {
        var local = HoraDeBrasilia.ConverterUtc(agoraUtc);
        var marcado = local.Date + TimeOnly.ParseExact(horario, "HH:mm", CultureInfo.InvariantCulture).ToTimeSpan();
        return HoraDeBrasilia.ConverterLocal(marcado > local ? marcado.AddDays(-1) : marcado);
    }

    public static DateTime CalcularProximoHorario(DateTime agoraUtc, string horario) =>
        HoraDeBrasilia.ConverterLocal(HoraDeBrasilia.ConverterUtc(CalcularUltimoHorario(agoraUtc, horario)).AddDays(1));

    public static int ContarFalhas(DateTime agoraUtc, string horario, IEnumerable<ExecucaoDeBackup> execucoes) =>
        execucoes.Count(e => e.Origem == EnumOrigemDoBackup.Agendado && e.Estado == EnumEstadoDoBackup.Falha && e.CriadaEm >= CalcularUltimoHorario(agoraUtc, horario));

    public static bool VerificarVencimento(DateTime agoraUtc, string horario, IReadOnlyCollection<ExecucaoDeBackup> execucoes)
    {
        var desde = CalcularUltimoHorario(agoraUtc, horario);
        if (execucoes.Any(e => e.Ativa || (e.Estado == EnumEstadoDoBackup.Sucesso && e.CriadaEm >= desde))) return false;
        if (ContarFalhas(agoraUtc, horario, execucoes) >= TentativasPorHorario) return false;
        return !execucoes.Any(e => e.Estado == EnumEstadoDoBackup.Falha && e.CriadaEm >= desde && agoraUtc - (e.TerminadaEm ?? e.CriadaEm) < EsperaDepoisDaFalha);
    }

    /// <summary>Ligado, mas sem cópia boa há mais de dois dias.</summary>
    public static bool VerificarAtraso(DateTime agoraUtc, ConfiguracaoDeBackup configuracao, DateTime? ultimaCopia) =>
        configuracao.Ligado && agoraUtc - (ultimaCopia ?? configuracao.CriadoEm) > PrazoSemCopia;
}
