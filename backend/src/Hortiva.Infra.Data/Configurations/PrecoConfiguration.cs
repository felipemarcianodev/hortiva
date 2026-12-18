using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class PrecoConfiguration : IEntityTypeConfiguration<Preco>
{
    public void Configure(EntityTypeBuilder<Preco> builder)
    {
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();
        builder.Property(p => p.Valor).HasColumnType("numeric(12,2)");
        builder.HasIndex(p => new { p.ItemId, p.LojaId }).IsUnique();
        builder.HasOne<Loja>().WithMany().HasForeignKey(p => p.LojaId).OnDelete(DeleteBehavior.Restrict);
    }
}
