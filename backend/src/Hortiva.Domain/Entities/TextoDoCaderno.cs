using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>Limpeza e limites dos textos do caderno. O validador da entrada e a entidade usam a mesma regra e a mesma mensagem.</summary>
public static class TextoDoCaderno
{
    /// <summary>O motivo de o texto não servir, ou nulo quando serve.</summary>
    public static string? ApontarErro(string? texto, int maximo, string campo, bool obrigatorio = false)
    {
        if (string.IsNullOrWhiteSpace(texto)) return obrigatorio ? $"{campo}: preencha o campo." : null;
        var limpo = texto.Trim();
        if (limpo.Length > maximo) return $"{campo}: use até {maximo} caracteres.";
        return limpo.Any(c => char.IsControl(c) && c is not ('\n' or '\r' or '\t')) ? $"{campo}: há um caractere inválido no texto." : null;
    }

    public static string? LimparOpcional(string? texto, int maximo, string campo)
    {
        if (ApontarErro(texto, maximo, campo) is { } erro) throw new EntradaInvalidaException(erro);
        return string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
    }

    public static string LimparObrigatorio(string? texto, int maximo, string campo)
    {
        if (ApontarErro(texto, maximo, campo, obrigatorio: true) is { } erro) throw new EntradaInvalidaException(erro);
        return texto!.Trim();
    }
}
