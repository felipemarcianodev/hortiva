using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Hortiva.Infra.Data.Context;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Repositories;

public class PreferenciasRepositorio(HortivaDbContext contexto, IUsuarioAtual usuario) : IPreferenciasRepositorio
{
    public Task<PreferenciasDoUsuario?> ObterAsync(CancellationToken cancellationToken = default) =>
        contexto.PreferenciasDosUsuarios.AsNoTracking().FirstOrDefaultAsync(p => p.UsuarioId == usuario.Id, cancellationToken);

    public Task GravarAsync(PreferenciasDoUsuario preferencias, CancellationToken cancellationToken = default) =>
        contexto.Database.ExecuteSqlAsync($"""
            INSERT INTO preferencias_dos_usuarios (usuario_id, paleta, atualizado_em)
            VALUES ({preferencias.UsuarioId}, {(int)preferencias.Paleta}, {preferencias.AtualizadoEm})
            ON CONFLICT (usuario_id) DO UPDATE SET paleta = excluded.paleta, atualizado_em = excluded.atualizado_em
            """, cancellationToken);
}
