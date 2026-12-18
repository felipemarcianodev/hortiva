using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface ICatalogoRepositorio
{
    /// <summary>Os itens que existem para as chaves pedidas, já com os preços de todas as lojas.</summary>
    Task<IReadOnlyList<ItemCatalogo>> ListarPorChavesAsync(IReadOnlyCollection<string> chaves, CancellationToken cancellationToken = default);

    void AdicionarItem(ItemCatalogo item);

    void AdicionarPreco(Preco preco);

    void RemoverPreco(Preco preco);
}
