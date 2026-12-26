using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class TokenDeAgenteConfiguration : IEntityTypeConfiguration<TokenDeAgente>
{
    public void Configure(EntityTypeBuilder<TokenDeAgente> builder)
    {
        builder.ToTable("tokens_de_agente");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).ValueGeneratedNever();
        builder.Property(t => t.Nome).HasMaxLength(TokenDeAgente.NomeMaximo).IsRequired();
        builder.Property(t => t.Hash).HasMaxLength(64).IsRequired();
        builder.Property(t => t.Prefixo).HasMaxLength(20).IsRequired();
        builder.HasIndex(t => t.DonoId);
        builder.HasIndex(t => t.Hash).IsUnique();
    }
}
