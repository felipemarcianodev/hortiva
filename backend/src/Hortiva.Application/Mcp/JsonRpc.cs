using System.Text.Json.Nodes;

namespace Hortiva.Application.Mcp;

/// <summary>Envelope do JSON-RPC 2.0: códigos de erro e montagem das respostas.</summary>
public static class JsonRpc
{
    public const int ErroDeLeitura = -32700;
    public const int RequisicaoInvalida = -32600;
    public const int MetodoDesconhecido = -32601;
    public const int ParametrosInvalidos = -32602;
    public const int TetoDiario = -32000;

    public static JsonObject MontarErro(JsonNode? id, int codigo, string mensagem) =>
        new() { ["jsonrpc"] = "2.0", ["id"] = id, ["error"] = new JsonObject { ["code"] = codigo, ["message"] = mensagem } };

    internal static JsonObject MontarResultado(JsonNode id, JsonObject resultado) => new() { ["jsonrpc"] = "2.0", ["id"] = id, ["result"] = resultado };

    internal static string? LerTexto(JsonNode? no) => no is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
}
