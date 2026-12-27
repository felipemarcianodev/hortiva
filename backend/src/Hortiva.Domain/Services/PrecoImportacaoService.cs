using System.Globalization;
using System.Text.Json;
using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Services;

/// <summary>Resultado de uma importação de preços: o que mudou e os itens que o chamador precisa adicionar ao repositório.</summary>
public sealed record ResultadoImportacaoDePrecos(int PrecosCriados, int LojasRenomeadas, IReadOnlyList<ItemCatalogo> ItensNovos);

/// <summary>
/// Importa o <c>quotes</c> do protótipo para o catálogo global. Nunca sobrescreve um preço existente
/// e só renomeia loja que ainda tem o nome padrão.
/// </summary>
public class PrecoImportacaoService
{
    public ResultadoImportacaoDePrecos Importar(
        IReadOnlyList<Loja> lojas,
        IReadOnlyList<ItemCatalogo> itensExistentes,
        IReadOnlyList<string?> nomesDasLojas,
        IReadOnlyDictionary<string, IReadOnlyList<JsonElement>> precos,
        DateTime agoraUtc)
    {
        ArgumentNullException.ThrowIfNull(lojas);
        ArgumentNullException.ThrowIfNull(itensExistentes);
        ArgumentNullException.ThrowIfNull(nomesDasLojas);
        ArgumentNullException.ThrowIfNull(precos);

        var renomeadas = RenomearLojasPadrao(lojas, nomesDasLojas);
        var existentes = itensExistentes.ToDictionary(i => i.Chave);
        var itensNovos = new List<ItemCatalogo>();
        var criados = 0;

        foreach (var (chave, valores) in precos.Where(p => ItemCatalogo.VerificarChave(p.Key)))
        {
            var lidos = LerValores(lojas, valores);
            if (lidos.Count == 0) continue;
            if (!existentes.TryGetValue(chave, out var item))
            {
                // Item novo: o nome provisório é a própria chave; o simulador acerta nome e unidade ao digitar o preço.
                item = ItemCatalogo.Criar(chave, MontarNomeProvisorio(chave), null);
                itensNovos.Add(item);
            }
            criados += PreencherPrecos(item, lidos, agoraUtc);
        }

        return new ResultadoImportacaoDePrecos(criados, renomeadas, itensNovos);
    }

    /// <summary>Os valores válidos, cada um com a loja da sua posição.</summary>
    private static List<(Loja Loja, decimal Valor)> LerValores(IReadOnlyList<Loja> lojas, IReadOnlyList<JsonElement> valores)
    {
        var lidos = new List<(Loja, decimal)>();
        for (var indice = 0; indice < Math.Min(valores.Count, Loja.Quantidade); indice++)
        {
            var loja = lojas.FirstOrDefault(l => l.Ordem == indice + 1);
            if (loja is not null && InterpretarValor(valores[indice]) is { } valor) lidos.Add((loja, valor));
        }
        return lidos;
    }

    /// <summary>Põe só os preços que faltam no item e devolve quantos entraram.</summary>
    private static int PreencherPrecos(ItemCatalogo item, List<(Loja Loja, decimal Valor)> lidos, DateTime agoraUtc)
    {
        var faltam = lidos.Where(l => !item.VerificarPreco(l.Loja.Id)).ToList();
        foreach (var (loja, valor) in faltam) item.DefinirPreco(loja.Id, valor, agoraUtc);
        return faltam.Count;
    }

    /// <summary>
    /// Lê um valor do protótipo: aceita número ou texto numérico (ponto decimal) e devolve nulo para
    /// vazio, null, texto não numérico, zero, negativo ou fora do limite. O resultado vem em centavos.
    /// </summary>
    public static decimal? InterpretarValor(JsonElement elemento)
    {
        decimal numero;
        switch (elemento.ValueKind)
        {
            case JsonValueKind.Number:
                if (!elemento.TryGetDecimal(out numero)) return null;
                break;
            case JsonValueKind.String:
                if (!decimal.TryParse(elemento.GetString()?.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out numero)) return null;
                break;
            default:
                return null;
        }

        var arredondado = Math.Round(numero, 2, MidpointRounding.AwayFromZero);
        return arredondado > 0 && arredondado <= Preco.ValorMaximo ? arredondado : null;
    }

    private static int RenomearLojasPadrao(IReadOnlyList<Loja> lojas, IReadOnlyList<string?> nomes)
    {
        var renomeadas = 0;
        for (var indice = 0; indice < Math.Min(nomes.Count, Loja.Quantidade); indice++)
        {
            var nome = Loja.NormalizarNome(nomes[indice]);
            var loja = lojas.FirstOrDefault(l => l.Ordem == indice + 1);
            if (nome is null || loja is null || !loja.TemNomePadrao || nome == loja.Nome) continue;
            loja.Renomear(nome);
            renomeadas++;
        }
        return renomeadas;
    }

    private static string MontarNomeProvisorio(string chave) =>
        chave.Length <= ItemCatalogo.TamanhoMaximoDoNome ? chave.Trim() : chave[..ItemCatalogo.TamanhoMaximoDoNome];
}
