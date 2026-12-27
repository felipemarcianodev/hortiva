using System.Text.Json.Nodes;

namespace Hortiva.Application.Mcp;

/// <summary>Monta o JSON Schema dos argumentos das ferramentas.</summary>
internal static class EsquemaMcp
{
    public static JsonObject DescreverCampo(string descricao) => new() { ["type"] = "string", ["description"] = descricao };

    public static JsonObject DescreverOpcoes(IEnumerable<string> valores, string descricao) =>
        new() { ["type"] = "string", ["enum"] = new JsonArray(valores.Select(v => (JsonNode)v).ToArray()), ["description"] = descricao };

    public static JsonObject MontarEsquema(string[] obrigatorios, params (string Nome, JsonObject Esquema)[] campos)
    {
        var propriedades = new JsonObject();
        foreach (var (nome, esquema) in campos) propriedades[nome] = esquema;
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = propriedades,
            ["required"] = new JsonArray(obrigatorios.Select(o => (JsonNode)o).ToArray()),
            ["additionalProperties"] = false,
        };
    }
}
