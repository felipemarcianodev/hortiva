using Hortiva.Domain.Entities;
using Hortiva.Domain.Exceptions;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hortiva.Infra.Data.Repositories;

/// <summary>Persiste o projeto e o instantâneo na mesma transação e traduz a corrida de versão em conflito do domínio.</summary>
public class UnidadeDeTrabalho(HortivaDbContext contexto) : IUnidadeDeTrabalho
{
    public async Task SalvarAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            await contexto.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException ex) when (ex.Entries.Any(e => e.Entity is Caderno or RegistroDoCaderno or Lembrete))
        {
            contexto.ChangeTracker.Clear();
            throw new ConflitoDoCadernoException();
        }
        catch (DbUpdateConcurrencyException ex)
        {
            throw await MontarConflitoAsync(ex, cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }
                                       && ex.Entries.Any(e => e.Entity is Projeto or ProjetoVersao))
        {
            // Duas gravações simultâneas geraram o mesmo número de versão: perdeu quem chegou depois.
            throw await MontarConflitoAsync(ex, cancellationToken);
        }
    }

    private async Task<ConflitoDeVersaoException> MontarConflitoAsync(DbUpdateException ex, CancellationToken cancellationToken)
    {
        var projetoId = ex.Entries.Select(e => e.Entity).OfType<Projeto>().Select(p => (Guid?)p.Id).FirstOrDefault()
            ?? ex.Entries.Select(e => e.Entity).OfType<ProjetoVersao>().Select(v => (Guid?)v.ProjetoId).FirstOrDefault();

        contexto.ChangeTracker.Clear();
        var versaoAtual = projetoId is null
            ? 0
            : await contexto.Projetos.AsNoTracking().Where(p => p.Id == projetoId).Select(p => p.Versao).FirstOrDefaultAsync(cancellationToken);
        return new ConflitoDeVersaoException(versaoAtual);
    }
}
