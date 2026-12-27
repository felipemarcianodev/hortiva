using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class EmailAdapter
{
    /// <summary>A senha nunca volta: a tela só sabe se ela existe e se ainda pode ser lida.</summary>
    public static ConfiguracaoDeEmailDto ConverterConfiguracao(ConfiguracaoDeEmail? c, bool temSenha) => c is null
        ? new ConfiguracaoDeEmailDto(false, null, null, true, null, false, null, null, null, null)
        : new ConfiguracaoDeEmailDto(true, c.Servidor, c.Porta, c.ConexaoSegura, c.Usuario, temSenha, c.Remetente, c.NomeDoRemetente, c.Destinatario, c.AtualizadoEm);

    public static EmailInformado ConverterRequisicao(SalvarEmailRequest r) =>
        new(r.Servidor, r.Porta, r.ConexaoSegura, r.Usuario, r.Senha, r.Remetente, r.NomeDoRemetente, r.Destinatario);
}
