using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class LojaConfiguration : IEntityTypeConfiguration<Loja>
{
    // Ids fixos: o seed é parte da migration e os ambientes precisam concordar entre si.
    public static readonly Guid IdLoja1 = new("a1b2c3d4-0001-4000-8000-000000000001");
    public static readonly Guid IdLoja2 = new("a1b2c3d4-0001-4000-8000-000000000002");
    public static readonly Guid IdLoja3 = new("a1b2c3d4-0001-4000-8000-000000000003");

    public void Configure(EntityTypeBuilder<Loja> builder)
    {
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.Property(l => l.Nome).HasMaxLength(Loja.TamanhoMaximoDoNome).IsRequired();
        builder.HasIndex(l => l.Ordem).IsUnique();

        builder.HasData(
            new { Id = IdLoja1, Nome = Loja.NomePadraoDaOrdem(1), Ordem = 1 },
            new { Id = IdLoja2, Nome = Loja.NomePadraoDaOrdem(2), Ordem = 2 },
            new { Id = IdLoja3, Nome = Loja.NomePadraoDaOrdem(3), Ordem = 3 });
    }
}
