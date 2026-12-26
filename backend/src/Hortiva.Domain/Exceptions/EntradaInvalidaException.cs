namespace Hortiva.Domain.Exceptions;

/// <summary>Texto, data ou opção que a regra do domínio não aceita.</summary>
public class EntradaInvalidaException(string mensagem) : DominioException(mensagem);
