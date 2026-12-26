using System.Globalization;
using System.Net;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Common;

/// <summary>Monta os e-mails. Todo texto do dono é codificado no HTML.</summary>
internal static class MensagensDeEmail
{
    private static readonly TimeSpan Atraso = TimeSpan.FromMinutes(10);

    public static MensagemDeEmail Teste() => Montar(
        "Hortiva: e-mail de teste", "E-mail de teste", ["Se você recebeu esta mensagem, os lembretes do Hortiva vão chegar por aqui."]);

    public static MensagemDeEmail DoLembrete(Lembrete lembrete, string projeto, ProximoPasso? passo, DateTime agoraUtc)
    {
        var linhas = new List<string> { $"Projeto: {projeto}", $"Marcado para {Hora(lembrete.Quando)} (horário de Brasília)." };
        if (lembrete.DoPasso && passo?.Data is { } data) linhas.Add($"Data do próximo passo: {data:dd/MM/yyyy}.");
        if (agoraUtc - lembrete.Quando > Atraso) linhas.Add($"Este e-mail saiu depois da hora marcada, em {Hora(agoraUtc)}.");
        return Montar($"Hortiva: {lembrete.Texto}", lembrete.Texto, linhas);
    }

    public static MensagemDeEmail FalhaNoBackup(string motivo) => Montar(
        "Hortiva: o backup não saiu", "O backup de hoje não saiu",
        [$"Motivo: {motivo}", $"Foram {AgendaDoBackup.TentativasPorHorario} tentativas. A próxima é no horário de amanhã, ou agora, em Configurações > Backup."]);

    private static string Hora(DateTime utc) => HoraDeBrasilia.DeUtc(utc).ToString("dd/MM/yyyy 'às' HH:mm", CultureInfo.InvariantCulture);

    private static MensagemDeEmail Montar(string assunto, string titulo, IReadOnlyList<string> linhas)
    {
        // O assunto fica numa linha só.
        var limpo = string.Join(' ', assunto.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        var html = $"""
            <!DOCTYPE html>
            <html lang="pt-BR"><body style="margin:0;padding:24px;background:#f3f5f0;font-family:Arial,sans-serif;color:#1d2b22">
            <div style="max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border-radius:12px">
            <h1 style="margin:0 0 16px;font-size:20px">{Codificar(titulo)}</h1>
            {string.Concat(linhas.Select(l => $"<p style=\"margin:0 0 8px;font-size:15px\">{Codificar(l)}</p>"))}
            </div></body></html>
            """;
        return new MensagemDeEmail(limpo.Length > 150 ? limpo[..149] + "…" : limpo, $"{titulo}\n\n{string.Join('\n', linhas)}\n", html);
    }

    private static string Codificar(string texto) => WebUtility.HtmlEncode(texto).Replace("\n", "<br>");
}
