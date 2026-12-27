using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;

namespace Hortiva.Domain.Services;

public class LojaService(ILojaRepositorio lojas)
{
    public async Task<Loja> RenomearLojaAsync(Guid id, string nome, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(nome);
        var loja = await ObterLojaAsync(id, cancellationToken);
        loja.Renomear(nome);
        return loja;
    }

    public async Task<Loja> ObterLojaAsync(Guid id, CancellationToken cancellationToken = default) =>
        await lojas.ObterAsync(id, cancellationToken) ?? throw new RecursoNaoEncontradoException("Loja não encontrada.");
}
