namespace Hortiva.Domain.Interfaces;

/// <summary>
/// Em nome de quem a operação roda. O banco só mostra os projetos desse usuário; sem usuário definido, não mostra nenhum (ADR-009).
/// </summary>
public interface IUsuarioAtual
{
    Guid? Id { get; }

    /// <summary>Rotina interna, sem usuário (o envio dos lembretes): enxerga os projetos de todos.</summary>
    bool Sistema { get; }

    /// <summary>O usuário, para gravar o dono. Falha quando não há um.</summary>
    Guid Exigir();
}
