using Hortiva.Domain.Entities;

namespace Hortiva.Domain.Interfaces;

public interface ICatalogoRepositorio
{
    /// <summary>Os itens que existem para as chaves pedidas, já com os preços de todas as lojas.</summary>
    Task<IReadOnlyList<ItemCatalogo>> ListarItensAsync(IReadOnlyCollection<string> chaves, CancellationToken cancellationToken = default);

    /// <summary>Os preços do item entram e saem junto com ele.</summary>
    void AdicionarItem(ItemCatalogo item);
}
