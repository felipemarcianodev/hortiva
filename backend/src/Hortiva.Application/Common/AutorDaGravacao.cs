using Hortiva.Domain.Entities;
using Hortiva.Domain.Enums;

namespace Hortiva.Application.Common;

/// <summary>Quem grava no caderno: a tela ou um agente pelo MCP. A API usa este tipo para não depender do Domain (ADR-002).</summary>
public sealed record AutorDaGravacao
{
    public static readonly AutorDaGravacao Tela = new(OrigemDoRegistro.Tela);

    internal OrigemDoRegistro Origem { get; }

    private AutorDaGravacao(OrigemDoRegistro origem) => Origem = origem;

    public static AutorDaGravacao IdentificarAgente(string nomeDoToken) => new(new OrigemDoRegistro(EnumOrigemRegistro.Mcp, nomeDoToken));
}
