namespace Hortiva.Domain.Exceptions;

/// <summary>O servidor de e-mail não aceitou ou não respondeu. A mensagem é mostrada ao dono e nunca leva a senha.</summary>
public class FalhaNoEnvioException(string mensagem, Exception? causa = null) : Exception(mensagem, causa);
