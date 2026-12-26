namespace Hortiva.Domain.Interfaces;

/// <summary>Conta de envio com a senha já decifrada: existe só durante o envio.</summary>
public sealed record ContaDeEmail(
    string Servidor, int Porta, bool ConexaoSegura, string? Usuario, string? Senha, string Remetente, string? NomeDoRemetente, string Destinatario)
{
    // O ToString do record mostraria a senha num log.
    public override string ToString() => $"{Servidor}:{Porta}";
}

public sealed record MensagemDeEmail(string Assunto, string Texto, string Html);

public interface IEnviadorDeEmail
{
    /// <summary>Envia ou lança <see cref="Exceptions.FalhaNoEnvioException"/> com o motivo em português.</summary>
    Task EnviarAsync(ContaDeEmail conta, MensagemDeEmail mensagem, CancellationToken cancellationToken = default);
}
