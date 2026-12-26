using Hortiva.Domain.Interfaces;

namespace Hortiva.Application.Common;

/// <summary>Guarda o usuário da requisição. Quem autentica define: o login do Keycloak ou o token de agente do MCP.</summary>
public class UsuarioAtual : IUsuarioAtual
{
    public Guid? Id { get; private set; }
    public bool Sistema { get; private set; }

    public void Definir(Guid id) => Id = id == Guid.Empty ? null : id;

    /// <summary>Só para rotina interna, nunca numa requisição.</summary>
    public void AgirComoSistema() => Sistema = true;

    public Guid Exigir() => Id ?? throw new InvalidOperationException("A operação exige um usuário, e nenhum foi definido.");
}
