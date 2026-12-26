namespace Hortiva.Application.Mcp;

/// <summary>Quem está chamando o MCP: um token válido e o que ele pode fazer.</summary>
public sealed record AgenteAutenticado(Guid TokenId, string Nome, bool PodeRegistrar);
