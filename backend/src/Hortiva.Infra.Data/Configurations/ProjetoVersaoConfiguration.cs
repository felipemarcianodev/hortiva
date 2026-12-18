using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class ProjetoVersaoConfiguration : IEntityTypeConfiguration<ProjetoVersao>
{
    public void Configure(EntityTypeBuilder<ProjetoVersao> builder)
    {
        builder.ToTable("projeto_versoes");
        builder.HasKey(v => v.Id);
        builder.Property(v => v.Dados).HasColumnType("jsonb").IsRequired();
        builder.HasIndex(v => new { v.ProjetoId, v.Versao }).IsUnique();
        builder.HasOne<Projeto>().WithMany().HasForeignKey(v => v.ProjetoId).OnDelete(DeleteBehavior.Cascade);
    }
}
