using System.Text.Json;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

/// <summary>Lê a cotação no formato do protótipo (<c>quotes</c>). Devolve nulo quando a forma está errada.</summary>
internal static class CotacaoAdapter
{
    /// <summary>A cotação que vem dentro do documento do projeto, no campo <c>quotes</c>.</summary>
    public static CotacaoImportada? ExtrairCotacao(JsonElement dados)
    {
        if (!dados.TryGetProperty("quotes", out var quotes) || quotes.ValueKind != JsonValueKind.Object) return null;
        quotes.TryGetProperty("stores", out var stores);
        quotes.TryGetProperty("prices", out var prices);
        return ConverterCotacao(stores, prices);
    }

    public static CotacaoImportada? ConverterCotacao(JsonElement stores, JsonElement prices)
    {
        if (ConverterNomes(stores) is not { } nomes || ConverterPrecos(prices) is not { } precos) return null;
        return precos.Count > CotacaoImportada.MaximoDeItens ? null : new CotacaoImportada(nomes, precos);
    }

    private static List<string?>? ConverterNomes(JsonElement stores)
    {
        if (VerificarAusencia(stores)) return [];
        if (stores.ValueKind != JsonValueKind.Array) return null;
        return stores.EnumerateArray().Select(e => e.ValueKind == JsonValueKind.String ? e.GetString() : null).ToList();
    }

    private static Dictionary<string, IReadOnlyList<JsonElement>>? ConverterPrecos(JsonElement prices)
    {
        var precos = new Dictionary<string, IReadOnlyList<JsonElement>>();
        if (VerificarAusencia(prices)) return precos;
        if (prices.ValueKind != JsonValueKind.Object) return null;
        foreach (var propriedade in prices.EnumerateObject())
        {
            if (propriedade.Value.ValueKind != JsonValueKind.Array) return null;
            precos[propriedade.Name] = propriedade.Value.EnumerateArray().Select(e => e.Clone()).ToList();
        }
        return precos;
    }

    private static bool VerificarAusencia(JsonElement elemento) => elemento.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null;
}
