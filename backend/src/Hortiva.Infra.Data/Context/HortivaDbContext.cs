using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Context;

public class HortivaDbContext(DbContextOptions<HortivaDbContext> options) : DbContext(options)
{
    public DbSet<Projeto> Projetos => Set<Projeto>();
    public DbSet<ProjetoVersao> ProjetoVersoes => Set<ProjetoVersao>();

    public DbSet<Caderno> Cadernos => Set<Caderno>();
    public DbSet<RegistroDoCaderno> RegistrosDoCaderno => Set<RegistroDoCaderno>();

    public DbSet<TokenDeAgente> TokensDeAgente => Set<TokenDeAgente>();
    public DbSet<ChamadaDeAgente> ChamadasDeAgente => Set<ChamadaDeAgente>();

    public DbSet<Lembrete> Lembretes => Set<Lembrete>();
    public DbSet<ConfiguracaoDeEmail> ConfiguracoesDeEmail => Set<ConfiguracaoDeEmail>();

    public DbSet<Loja> Lojas => Set<Loja>();
    public DbSet<ItemCatalogo> ItensCatalogo => Set<ItemCatalogo>();
    public DbSet<Preco> Precos => Set<Preco>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(HortivaDbContext).Assembly);
    }
}
