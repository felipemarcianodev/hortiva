namespace Hortiva.Domain.Exceptions;

/// <summary>A cópia ou a conexão falhou. A mensagem é mostrada ao dono e nunca leva chave, senha nem a saída das ferramentas.</summary>
public class FalhaNoBackupException(string mensagem) : Exception(mensagem);
