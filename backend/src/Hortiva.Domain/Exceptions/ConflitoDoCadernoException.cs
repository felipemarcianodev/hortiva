namespace Hortiva.Domain.Exceptions;

/// <summary>Duas mudanças simultâneas no mesmo caderno: perdeu quem chegou depois.</summary>
public class ConflitoDoCadernoException()
    : DominioException("O caderno foi alterado ao mesmo tempo por outra sessão. Atualize e tente de novo.");
