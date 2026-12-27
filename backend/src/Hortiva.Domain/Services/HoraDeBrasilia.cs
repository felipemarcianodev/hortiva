namespace Hortiva.Domain.Services;

/// <summary>Converte entre UTC, usado no banco, e o horário de Brasília, usado nas telas e nos e-mails.</summary>
public static class HoraDeBrasilia
{
    // Sem a base de fusos no sistema, vale o UTC−3, sem horário de verão.
    private static readonly TimeZoneInfo Fuso = TimeZoneInfo.TryFindSystemTimeZoneById("America/Sao_Paulo", out var fuso)
        ? fuso
        : TimeZoneInfo.CreateCustomTimeZone("Brasilia", TimeSpan.FromHours(-3), "Brasília", "Brasília");

    public static DateTime ConverterLocal(DateTime local) => TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), Fuso);

    public static DateTime ConverterUtc(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Fuso);
}
