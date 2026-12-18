using System.Text.Json;
using Hortiva.Domain.Interfaces;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Services;

/// <summary>
/// Prepara a importação de preços do <c>quotes</c> do protótipo sem gravar: quem chama grava junto com o resto
/// (o caso de uso de preços, ou a importação de projeto, na mesma transação).
/// </summary>
public class ImportadorDePrecos(
    ILojaRepositorio lojas,
    ICatalogoRepositorio catalogo,
    PrecoImportacaoService importacao,
    TimeProvider relogio)
{
    public const int MaximoDeItens = 5000;

    /// <summary>Interpreta o formato do protótipo. Devolve nulo se <c>stores</c> ou <c>prices</c> tiverem forma errada.</summary>
    public static (IReadOnlyList<string?> Nomes, IReadOnlyDictionary<string, IReadOnlyList<JsonElement>> Precos)? Extrair(JsonElement stores, JsonElement prices)
    {
        var nomes = new List<string?>();
        if (stores.ValueKind == JsonValueKind.Array)
            nomes.AddRange(stores.EnumerateArray().Select(e => e.ValueKind == JsonValueKind.String ? e.GetString() : null));
        else if (stores.ValueKind is not (JsonValueKind.Undefined or JsonValueKind.Null))
            return null;

        var precos = new Dictionary<string, IReadOnlyList<JsonElement>>();
        if (prices.ValueKind == JsonValueKind.Object)
        {
            foreach (var propriedade in prices.EnumerateObject())
            {
                if (propriedade.Value.ValueKind != JsonValueKind.Array) return null;
                precos[propriedade.Name] = propriedade.Value.EnumerateArray().Select(e => e.Clone()).ToList();
            }
        }
        else if (prices.ValueKind is not (JsonValueKind.Undefined or JsonValueKind.Null))
        {
            return null;
        }

        return precos.Count > MaximoDeItens ? null : (nomes, precos);
    }

    /// <summary>Aplica a regra de importação e deixa as mudanças pendentes no contexto (sem salvar).</summary>
    public async Task<ResultadoImportacaoDePrecos> PrepararAsync(
        IReadOnlyList<string?> nomes,
        IReadOnlyDictionary<string, IReadOnlyList<JsonElement>> precos,
        CancellationToken cancellationToken)
    {
        var listaDeLojas = await lojas.ListarAsync(cancellationToken);
        var itens = await catalogo.ListarPorChavesAsync(precos.Keys.ToList(), cancellationToken);

        var resultado = importacao.Importar(listaDeLojas, itens, nomes, precos, relogio.GetUtcNow().UtcDateTime);
        foreach (var item in resultado.ItensNovos) catalogo.AdicionarItem(item);
        foreach (var preco in resultado.PrecosNovos) catalogo.AdicionarPreco(preco);
        return resultado;
    }
}
