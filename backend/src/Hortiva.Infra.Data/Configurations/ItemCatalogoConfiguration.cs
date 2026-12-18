using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class ItemCatalogoConfiguration : IEntityTypeConfiguration<ItemCatalogo>
{
    public void Configure(EntityTypeBuilder<ItemCatalogo> builder)
    {
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();
        builder.Property(i => i.Chave).HasMaxLength(ItemCatalogo.TamanhoMaximoDaChave).IsRequired();
        builder.Property(i => i.Nome).HasMaxLength(ItemCatalogo.TamanhoMaximoDoNome).IsRequired();
        builder.Property(i => i.Unidade).HasMaxLength(ItemCatalogo.TamanhoMaximoDaUnidade).IsRequired();
        builder.HasIndex(i => i.Chave).IsUnique();

        builder.HasMany(i => i.Precos).WithOne().HasForeignKey(p => p.ItemId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(i => i.Precos).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
