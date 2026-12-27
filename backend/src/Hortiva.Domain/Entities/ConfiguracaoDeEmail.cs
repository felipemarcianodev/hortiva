using System.Net.Mail;
using Hortiva.Domain.Exceptions;

namespace Hortiva.Domain.Entities;

/// <summary>
/// Servidor de e-mail cadastrado pelo dono em Configurações (linha única), no padrão do meu-portfolio. A senha só existe cifrada
/// e nunca volta pela API.
/// </summary>
public class ConfiguracaoDeEmail
{
    public const int IdUnico = 1;
    public const int TamanhoMaximo = 200;
    public const int TamanhoMaximoDaSenha = 500;

    public int Id { get; private set; } = IdUnico;
    public string Servidor { get; private set; } = string.Empty;
    public int Porta { get; private set; }

    /// <summary>TLS: direto na porta 465 e negociado depois de conectar (STARTTLS) nas outras.</summary>
    public bool ConexaoSegura { get; private set; }

    public string? Usuario { get; private set; }
    public string? SenhaCifrada { get; private set; }
    public string Remetente { get; private set; } = string.Empty;
    public string? NomeDoRemetente { get; private set; }
    public string Destinatario { get; private set; } = string.Empty;
    public DateTime AtualizadoEm { get; private set; }

    /// <summary>
    /// Troca os dados. <paramref name="senhaCifrada"/> nula mantém a senha salva, que só vale para o servidor, a porta e o
    /// usuário em que foi digitada: trocar um deles pede a senha de novo, para ela nunca ir parar em outro servidor.
    /// </summary>
    public void Configurar(
        string? servidor, int? porta, bool conexaoSegura, string? usuario, string? senhaCifrada,
        string? remetente, string? nomeDoRemetente, string? destinatario, DateTime agoraUtc)
    {
        var host = Limpar(servidor, "Servidor") ?? throw new EntradaInvalidaException("Informe o servidor SMTP.");
        if (Uri.CheckHostName(host) == UriHostNameType.Unknown) throw new EntradaInvalidaException("O servidor deve ser só o endereço, como smtp.exemplo.com.br.");
        if (porta is not (>= 1 and <= 65535)) throw new EntradaInvalidaException("A porta deve estar entre 1 e 65535.");
        var login = Limpar(usuario, "Usuário");
        if (login is not null && !conexaoSegura) throw new EntradaInvalidaException("Com usuário e senha, a conexão segura precisa ficar ligada.");
        var de = LimparEmail(remetente, "do remetente");
        var para = LimparEmail(destinatario, "de quem recebe");
        var nome = Limpar(nomeDoRemetente, "Nome do remetente");

        if (login is null) senhaCifrada = null;
        else if (senhaCifrada is null)
        {
            if (SenhaCifrada is null) throw new EntradaInvalidaException("Informe a senha do e-mail.");
            var mesmaConta = string.Equals(Servidor, host, StringComparison.OrdinalIgnoreCase) && Porta == porta && Usuario == login;
            if (!mesmaConta) throw new EntradaInvalidaException("Você trocou o servidor, a porta ou o usuário: informe a senha de novo.");
            senhaCifrada = SenhaCifrada;
        }

        Servidor = host;
        Porta = porta.Value;
        ConexaoSegura = conexaoSegura;
        Usuario = login;
        SenhaCifrada = senhaCifrada;
        Remetente = de;
        NomeDoRemetente = nome;
        Destinatario = para;
        AtualizadoEm = agoraUtc;
    }

    private static string? Limpar(string? valor, string campo)
    {
        var limpo = valor?.Trim();
        if (string.IsNullOrEmpty(limpo)) return null;
        if (limpo.Length > TamanhoMaximo) throw new EntradaInvalidaException($"{campo}: use até {TamanhoMaximo} caracteres.");
        if (limpo.Any(char.IsControl)) throw new EntradaInvalidaException($"{campo}: não use quebra de linha.");
        return limpo;
    }

    private static string LimparEmail(string? valor, string de)
    {
        var limpo = Limpar(valor, $"E-mail {de}");
        if (limpo is null || !MailAddress.TryCreate(limpo, out var lido) || lido.Address != limpo || !lido.Host.Contains('.'))
            throw new EntradaInvalidaException($"Informe um e-mail {de} válido.");
        return limpo;
    }
}
