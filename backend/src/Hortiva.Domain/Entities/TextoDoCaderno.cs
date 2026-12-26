using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>Limpeza e limites dos textos do caderno.</summary>
internal static class TextoDoCaderno
{
    public static string? Opcional(string? texto, int maximo, string campo)
    {
        if (string.IsNullOrWhiteSpace(texto)) return null;
        var limpo = texto.Trim();
        if (limpo.Length > maximo) throw new EntradaInvalidaException($"{campo}: use até {maximo} caracteres.");
        if (limpo.Any(c => char.IsControl(c) && c is not ('\n' or '\r' or '\t')))
            throw new EntradaInvalidaException($"{campo}: há um caractere inválido no texto.");
        return limpo;
    }

    public static string Obrigatorio(string? texto, int maximo, string campo) =>
        Opcional(texto, maximo, campo) ?? throw new EntradaInvalidaException($"{campo}: preencha o campo.");
}
