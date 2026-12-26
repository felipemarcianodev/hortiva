using Hortiva.Domain.Entities;
using Hortiva.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Context;

public class HortivaDbContext(DbContextOptions<HortivaDbContext> options, IUsuarioAtual usuario) : DbContext(options)
{
    private Guid? DonoId => usuario.Id;
    private bool VeTudo => usuario.Sistema;

    public DbSet<Projeto> Projetos => Set<Projeto>();
    public DbSet<ProjetoVersao> ProjetoVersoes => Set<ProjetoVersao>();

    public DbSet<Caderno> Cadernos => Set<Caderno>();
    public DbSet<RegistroDoCaderno> RegistrosDoCaderno => Set<RegistroDoCaderno>();

    public DbSet<TokenDeAgente> TokensDeAgente => Set<TokenDeAgente>();
    public DbSet<ChamadaDeAgente> ChamadasDeAgente => Set<ChamadaDeAgente>();

    public DbSet<Lembrete> Lembretes => Set<Lembrete>();
    public DbSet<ConfiguracaoDeEmail> ConfiguracoesDeEmail => Set<ConfiguracaoDeEmail>();

    public DbSet<ConfiguracaoDeBackup> ConfiguracoesDeBackup => Set<ConfiguracaoDeBackup>();
    public DbSet<ExecucaoDeBackup> ExecucoesDeBackup => Set<ExecucaoDeBackup>();

    public DbSet<PreferenciasDoUsuario> PreferenciasDosUsuarios => Set<PreferenciasDoUsuario>();

    public DbSet<Loja> Lojas => Set<Loja>();
    public DbSet<ItemCatalogo> ItensCatalogo => Set<ItemCatalogo>();
    public DbSet<Preco> Precos => Set<Preco>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(HortivaDbContext).Assembly);

        // Cada um só enxerga o que é seu, em toda consulta. Sem usuário definido, nada aparece.
        // O catálogo de preços, o e-mail e o backup valem para todos e ficam sem filtro.
        modelBuilder.Entity<Projeto>().HasQueryFilter(p => VeTudo || p.DonoId == DonoId);
        modelBuilder.Entity<ProjetoVersao>().HasQueryFilter(v => VeTudo || Projetos.Any(p => p.Id == v.ProjetoId));
        modelBuilder.Entity<Caderno>().HasQueryFilter(c => VeTudo || Projetos.Any(p => p.Id == c.ProjetoId));
        modelBuilder.Entity<RegistroDoCaderno>().HasQueryFilter(r => VeTudo || Projetos.Any(p => p.Id == r.ProjetoId));
        modelBuilder.Entity<Lembrete>().HasQueryFilter(l => VeTudo || Projetos.Any(p => p.Id == l.ProjetoId));
        modelBuilder.Entity<TokenDeAgente>().HasQueryFilter(t => VeTudo || t.DonoId == DonoId);
        modelBuilder.Entity<PreferenciasDoUsuario>().HasQueryFilter(p => VeTudo || p.UsuarioId == DonoId);
        modelBuilder.Entity<ChamadaDeAgente>().HasQueryFilter(c => VeTudo || TokensDeAgente.Any(t => t.Id == c.TokenId));
    }
}
