using System.Text.Json;
using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

/// <summary>Preço informado para um item numa loja. Sem valor, o preço é apagado.</summary>
public sealed record PrecoInformado(string Chave, string Nome, string? Unidade, Guid LojaId, decimal? Valor);

/// <summary>Cotação do protótipo: os nomes das lojas e os valores de cada item, na ordem das lojas.</summary>
public sealed record CotacaoImportada(IReadOnlyList<string?> Nomes, IReadOnlyDictionary<string, IReadOnlyList<JsonElement>> Precos)
{
    public const int MaximoDeItens = 5000;
}

/// <summary>Ações sobre os preços do catálogo. Deixa as mudanças pendentes: quem chama grava, junto com o resto do caso de uso.</summary>
public class PrecoService(
    LojaService servicoLojas, ILojaRepositorio lojas, ICatalogoRepositorio catalogo, PrecoImportacaoService importacao, TimeProvider relogio)
{
    /// <summary>Nulo quando o pedido era apagar o preço de um item que não existe.</summary>
    public async Task<ItemCatalogo?> DefinirPrecoAsync(PrecoInformado preco, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(preco);
        var loja = await servicoLojas.ObterLojaAsync(preco.LojaId, cancellationToken);
        if (await ObterItemAsync(preco, cancellationToken) is not { } item) return null;

        item.Descrever(preco.Nome, preco.Unidade);
        if (preco.Valor is { } valor) item.DefinirPreco(loja.Id, valor, relogio.ObterAgora());
        else item.RemoverPreco(loja.Id);
        return item;
    }

    public async Task<ResultadoImportacaoDePrecos> ImportarCotacaoAsync(CotacaoImportada cotacao, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(cotacao);
        var listaDeLojas = await lojas.ListarAsync(cancellationToken);
        var itens = await catalogo.ListarItensAsync(cotacao.Precos.Keys.ToList(), cancellationToken);

        var resultado = importacao.Importar(listaDeLojas, itens, cotacao.Nomes, cotacao.Precos, relogio.ObterAgora());
        foreach (var item in resultado.ItensNovos) catalogo.AdicionarItem(item);
        return resultado;
    }

    private async Task<ItemCatalogo?> ObterItemAsync(PrecoInformado preco, CancellationToken cancellationToken)
    {
        var item = (await catalogo.ListarItensAsync([preco.Chave], cancellationToken)).FirstOrDefault();
        // Sem preço para apagar, não há motivo para criar o item.
        if (item is not null || preco.Valor is null) return item;

        item = ItemCatalogo.Criar(preco.Chave, preco.Nome, preco.Unidade);
        catalogo.AdicionarItem(item);
        return item;
    }
}
