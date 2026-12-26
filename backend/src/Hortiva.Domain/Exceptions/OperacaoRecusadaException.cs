namespace Hortiva.Domain.Exceptions;

/// <summary>O pedido é válido, mas o estado atual não permite (por exemplo, desfazer uma mudança que já foi substituída).</summary>
public class OperacaoRecusadaException(string mensagem) : DominioException(mensagem);
