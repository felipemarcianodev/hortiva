using System.Net.Sockets;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace Hortiva.Infra.Data.Servicos;

/// <summary>Envio por SMTP com o MailKit, que atende TLS direto (465) e STARTTLS (587). A mensagem de erro nunca leva a senha.</summary>
public class EnviadorDeEmail : IEnviadorDeEmail
{
    private static readonly TimeSpan Limite = TimeSpan.FromSeconds(30);

    public async Task EnviarAsync(ContaDeEmail conta, MensagemDeEmail mensagem, CancellationToken cancellationToken = default)
    {
        using var prazo = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        prazo.CancelAfter(Limite);

        using var email = new MimeMessage();
        email.From.Add(new MailboxAddress(conta.NomeDoRemetente ?? "Hortiva", conta.Remetente));
        email.To.Add(new MailboxAddress(string.Empty, conta.Destinatario));
        email.Subject = mensagem.Assunto;
        email.Body = new BodyBuilder { TextBody = mensagem.Texto, HtmlBody = mensagem.Html }.ToMessageBody();

        using var smtp = new SmtpClient();
        try
        {
            var seguranca = !conta.ConexaoSegura ? SecureSocketOptions.None : conta.Porta == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;
            await smtp.ConnectAsync(conta.Servidor, conta.Porta, seguranca, prazo.Token);
            if (conta.Usuario is not null) await smtp.AuthenticateAsync(conta.Usuario, conta.Senha ?? string.Empty, prazo.Token);
            await smtp.SendAsync(email, prazo.Token);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested && ExplicarFalha(ex) is { } motivo)
        {
            throw new FalhaNoEnvioException(motivo, ex);
        }

        // O servidor já aceitou a mensagem: uma falha na despedida não pode virar nova tentativa.
        try { await smtp.DisconnectAsync(true, prazo.Token); }
        catch (Exception) when (!cancellationToken.IsCancellationRequested) { }
    }

    private static string? ExplicarFalha(Exception ex) => ex switch
    {
        AuthenticationException => "O servidor de e-mail recusou o usuário ou a senha.",
        SslHandshakeException => "Não foi possível abrir a conexão segura. Confira a porta: 465 ou 587.",
        NotSupportedException => "O servidor não oferece conexão segura nesta porta. Confira a porta: 465 ou 587.",
        SmtpCommandException { ErrorCode: SmtpErrorCode.SenderNotAccepted } => "O servidor recusou o e-mail do remetente.",
        SmtpCommandException { ErrorCode: SmtpErrorCode.RecipientNotAccepted } => "O servidor recusou o e-mail de quem recebe.",
        SmtpCommandException c => $"O servidor de e-mail recusou a mensagem (código {(int)c.StatusCode}).",
        SocketException => "Não foi possível conectar ao servidor de e-mail. Confira o endereço, a porta e a internet.",
        OperationCanceledException or TimeoutException => "O servidor de e-mail demorou demais para responder.",
        IOException or ProtocolException or ServiceNotAuthenticatedException => "A conexão com o servidor de e-mail caiu no meio do envio.",
        _ => null,
    };
}
