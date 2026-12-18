using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hortiva.Infra.Data.Context;

public class HortivaDbContext(DbContextOptions<HortivaDbContext> options) : DbContext(options)
{
    public DbSet<Projeto> Projetos => Set<Projeto>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(HortivaDbContext).Assembly);
    }
}
