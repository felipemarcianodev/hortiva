using System.Globalization;
using System.Text.Json;
using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Services;

/// <summary>Resultado de uma importação de preços: o que mudou e o que o chamador precisa adicionar ao repositório.</summary>
public sealed record ResultadoImportacaoDePrecos(
    int PrecosCriados,
    int LojasRenomeadas,
    IReadOnlyList<ItemCatalogo> ItensNovos,
    IReadOnlyList<Preco> PrecosNovos);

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
        var renomeadas = RenomearLojasComNomePadrao(lojas, nomesDasLojas);

        var itens = itensExistentes.ToDictionary(i => i.Chave);
        var itensNovos = new List<ItemCatalogo>();
        var precosNovos = new List<Preco>();

        foreach (var (chave, valores) in precos)
        {
            if (!ItemCatalogo.ChaveValida(chave)) continue;

            for (var indice = 0; indice < Math.Min(valores.Count, Loja.Quantidade); indice++)
            {
                var valor = InterpretarValor(valores[indice]);
                var loja = lojas.FirstOrDefault(l => l.Ordem == indice + 1);
                if (valor is null || loja is null) continue;

                if (!itens.TryGetValue(chave, out var item))
                {
                    // Item novo: o nome provisório é a própria chave; o simulador acerta nome e unidade ao digitar o preço.
                    item = ItemCatalogo.Criar(chave, NomeProvisorio(chave), null);
                    itens[chave] = item;
                    itensNovos.Add(item);
                }

                if (item.Precos.Any(p => p.LojaId == loja.Id)) continue;
                precosNovos.Add(Preco.Criar(item.Id, loja.Id, valor.Value, agoraUtc));
            }
        }

        return new ResultadoImportacaoDePrecos(precosNovos.Count, renomeadas, itensNovos, precosNovos);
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

    private static int RenomearLojasComNomePadrao(IReadOnlyList<Loja> lojas, IReadOnlyList<string?> nomes)
    {
        var renomeadas = 0;
        for (var indice = 0; indice < Math.Min(nomes.Count, Loja.Quantidade); indice++)
        {
            var nome = Loja.NomeValido(nomes[indice]);
            var loja = lojas.FirstOrDefault(l => l.Ordem == indice + 1);
            if (nome is null || loja is null || !loja.TemNomePadrao || nome == loja.Nome) continue;
            loja.Renomear(nome);
            renomeadas++;
        }
        return renomeadas;
    }

    private static string NomeProvisorio(string chave) =>
        chave.Length <= ItemCatalogo.TamanhoMaximoDoNome ? chave.Trim() : chave[..ItemCatalogo.TamanhoMaximoDoNome];
}
