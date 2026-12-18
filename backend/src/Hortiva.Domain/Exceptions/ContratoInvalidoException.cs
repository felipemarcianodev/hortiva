namespace Hortiva.Domain.Exceptions;

/// <summary>O JSON do projeto não cumpre o contrato mínimo do simulador.</summary>
public class ContratoInvalidoException(string mensagem) : DominioException(mensagem);
