using System.Text.Json.Nodes;

namespace Hortiva.Application.Mcp;

public interface IServidorMcp
{
    /// <summary>Processa uma mensagem JSON-RPC. Nulo quando é notificação, que não tem resposta.</summary>
    Task<JsonObject?> ProcessarAsync(JsonNode? mensagem, AgenteAutenticado agente, CancellationToken cancellationToken = default);
}
