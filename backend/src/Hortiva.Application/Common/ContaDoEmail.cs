using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Common;

internal static class ContaDoEmail
{
    /// <summary>Decifra a senha só na hora do envio.</summary>
    public static ContaDeEmail Abrir(ConfiguracaoDeEmail c, ICofreDeSegredos cofre)
    {
        var senha = c.Usuario is null ? null : cofre.Decifrar(c.SenhaCifrada)
            ?? throw new FalhaNoEnvioException("A senha salva não pôde ser lida, porque a chave que a protege mudou. Informe a senha de novo em Configurações > E-mail.");
        return new ContaDeEmail(c.Servidor, c.Porta, c.ConexaoSegura, c.Usuario, senha, c.Remetente, c.NomeDoRemetente, c.Destinatario);
    }
}
