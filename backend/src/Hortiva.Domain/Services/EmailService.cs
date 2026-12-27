using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Dados da conta de envio. Senha vazia mantém a salva.</summary>
public sealed record EmailInformado(
    string? Servidor, int? Porta, bool ConexaoSegura, string? Usuario, string? Senha, string? Remetente, string? NomeDoRemetente, string? Destinatario)
{
    // O ToString do record mostraria a senha num log.
    public override string ToString() => nameof(EmailInformado);
}

/// <summary>Ações sobre a conta que envia os e-mails. As mudanças ficam pendentes: quem chama grava.</summary>
public class EmailService(ILembreteRepositorio repositorio, ICofreDeSegredos cofre, TimeProvider relogio)
{
    public async Task<ConfiguracaoDeEmail> ConfigurarEmailAsync(EmailInformado email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var salva = await repositorio.ObterEmailAsync(cancellationToken);
        var configuracao = salva ?? new ConfiguracaoDeEmail();
        configuracao.Configurar(
            email.Servidor, email.Porta, email.ConexaoSegura, email.Usuario, string.IsNullOrEmpty(email.Senha) ? null : cofre.Cifrar(email.Senha),
            email.Remetente, email.NomeDoRemetente, email.Destinatario, relogio.ObterAgora());
        if (salva is null) repositorio.AdicionarEmail(configuracao);
        return configuracao;
    }

    /// <summary>Falso quando não havia o que apagar.</summary>
    public async Task<bool> RemoverEmailAsync(CancellationToken cancellationToken = default)
    {
        if (await repositorio.ObterEmailAsync(cancellationToken) is not { } salva) return false;
        repositorio.RemoverEmail(salva);
        return true;
    }

    /// <summary>Decifra a senha só na hora do envio.</summary>
    public ContaDeEmail AbrirConta(ConfiguracaoDeEmail c)
    {
        ArgumentNullException.ThrowIfNull(c);
        var senha = c.Usuario is null ? null : cofre.Decifrar(c.SenhaCifrada)
            ?? throw new FalhaNoEnvioException("A senha salva não pôde ser lida, porque a chave que a protege mudou. Informe a senha de novo em Configurações > E-mail.");
        return new ContaDeEmail(c.Servidor, c.Porta, c.ConexaoSegura, c.Usuario, senha, c.Remetente, c.NomeDoRemetente, c.Destinatario);
    }

    /// <summary>A senha está salva e ainda pode ser lida?</summary>
    public bool VerificarSenha(ConfiguracaoDeEmail? c) => cofre.Decifrar(c?.SenhaCifrada) is not null;
}
