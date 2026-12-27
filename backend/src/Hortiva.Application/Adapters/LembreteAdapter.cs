using System.Globalization;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class LembreteAdapter
{
    private static readonly string[] Formatos = ["yyyy-MM-dd'T'HH:mm", "yyyy-MM-dd'T'HH:mm:ss"];

    public static LembretesDto ConverterLista(bool emailConfigurado, IReadOnlyList<Lembrete> lembretes) =>
        new(emailConfigurado, lembretes.Select(ConverterLembrete).ToList());

    /// <summary>A requisição já passou pelo validador.</summary>
    public static LembreteInformado ConverterRequisicao(CriarLembreteRequest requisicao) =>
        new(requisicao.Texto, requisicao.DoPasso, ConverterHora(requisicao.Quando)!.Value);

    /// <summary>Data e hora de Brasília, sem fuso. Nulo quando o formato está errado.</summary>
    public static DateTime? ConverterHora(string? quando) =>
        DateTime.TryParseExact(quando, Formatos, CultureInfo.InvariantCulture, DateTimeStyles.None, out var local) ? local : null;

    private static LembreteDto ConverterLembrete(Lembrete l) => new(
        l.Id, l.Texto, l.DoPasso, l.Quando, l.Estado, l.Tentativas,
        l.Estado == EnumEstadoDoLembrete.Agendado && l.Tentativas > 0 ? l.ProximaTentativaEm : null, l.EnviadoEm, l.Erro);
}
