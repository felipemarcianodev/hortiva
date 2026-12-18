namespace Hortiva.Domain.Exceptions;

/// <summary>Base das exceções de regra de negócio do domínio.</summary>
public abstract class DominioException(string mensagem) : Exception(mensagem);
