namespace Hortiva.Domain.Exceptions;

/// <summary>Projeto ou versão de projeto inexistente.</summary>
public class RecursoNaoEncontradoException(string mensagem) : DominioException(mensagem);
