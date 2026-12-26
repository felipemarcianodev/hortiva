using Hortiva.Domain.Enums;

namespace Hortiva.Domain.Entities;

/// <summary>De onde veio a gravação: a tela ou o MCP, neste caso com o nome do token.</summary>
public sealed record OrigemDoRegistro(EnumOrigemRegistro Tipo, string? Nome = null)
{
    public static readonly OrigemDoRegistro Tela = new(EnumOrigemRegistro.Tela);
}
