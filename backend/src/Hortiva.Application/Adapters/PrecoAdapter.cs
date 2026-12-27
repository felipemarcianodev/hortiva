using System.Text.Json;
using Hortiva.Application.Dtos;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Services;

namespace Hortiva.Application.Adapters;

internal static class PrecoAdapter
{
    public static LojaDto ConverterLoja(Loja loja) => new(loja.Id, loja.Nome, loja.Ordem);

    /// <summary>A requisição já passou pelo validador.</summary>
    public static PrecoInformado ConverterRequisicao(DefinirPrecoRequest requisicao) =>
        new(requisicao.Chave!, requisicao.Nome!, requisicao.Unidade, requisicao.LojaId!.Value, ConverterValor(requisicao.Valor));

    /// <summary>Preços na ordem das lojas. Item que ainda não existe sai sem nenhum.</summary>
    public static PrecoDoItemDto ConverterItem(string chave, ItemCatalogo? item, IReadOnlyList<Loja> lojas)
    {
        var valores = new decimal?[Loja.Quantidade];
        foreach (var loja in lojas)
            valores[loja.Ordem - 1] = item?.Precos.FirstOrDefault(p => p.LojaId == loja.Id)?.Valor;
        return new PrecoDoItemDto(chave, valores);
    }

    public static decimal? ConverterValor(JsonElement valor) => PrecoImportacaoService.InterpretarValor(valor);

    /// <summary>Valor nulo, ausente ou texto vazio: o pedido é para apagar o preço.</summary>
    public static bool VerificarAusencia(JsonElement valor) =>
        valor.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
        || (valor.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(valor.GetString()));
}
