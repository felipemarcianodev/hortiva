using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class CadernoConfiguration : IEntityTypeConfiguration<Caderno>
{
    public void Configure(EntityTypeBuilder<Caderno> builder)
    {
        builder.ToTable("cadernos");
        builder.HasKey(c => c.ProjetoId);
        builder.Property(c => c.ProjetoId).ValueGeneratedNever();
        builder.Property(c => c.PassoTexto).HasMaxLength(Caderno.TamanhoMaximoDoPasso);
        builder.Property(c => c.Revisao).IsConcurrencyToken();
        builder.Ignore(c => c.ProximoPasso);
        builder.HasOne<Projeto>().WithOne().HasForeignKey<Caderno>(c => c.ProjetoId).OnDelete(DeleteBehavior.Cascade);
    }
}
