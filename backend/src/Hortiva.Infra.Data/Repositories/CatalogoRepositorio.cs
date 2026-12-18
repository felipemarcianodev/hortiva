using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class CatalogoRepositorio(HortivaDbContext contexto) : ICatalogoRepositorio
{
    public async Task<IReadOnlyList<ItemCatalogo>> ListarPorChavesAsync(IReadOnlyCollection<string> chaves, CancellationToken cancellationToken = default)
    {
        var lista = chaves.ToArray();
        return await contexto.ItensCatalogo.Include(i => i.Precos).Where(i => lista.Contains(i.Chave)).ToListAsync(cancellationToken);
    }

    public void AdicionarItem(ItemCatalogo item) => contexto.ItensCatalogo.Add(item);

    public void AdicionarPreco(Preco preco) => contexto.Precos.Add(preco);

    public void RemoverPreco(Preco preco) => contexto.Precos.Remove(preco);
}
