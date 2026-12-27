namespace Hortiva.Domain.Services;

public static class RelogioExtensions
{
    /// <summary>Data e hora atuais em UTC, como o banco guarda.</summary>
    public static DateTime ObterAgora(this TimeProvider relogio) => relogio.GetUtcNow().UtcDateTime;
}
