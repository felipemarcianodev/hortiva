using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class LembreteConfiguration : IEntityTypeConfiguration<Lembrete>
{
    public void Configure(EntityTypeBuilder<Lembrete> builder)
    {
        builder.ToTable("lembretes");
        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();
        builder.Property(l => l.Texto).HasMaxLength(Lembrete.TamanhoMaximo).IsRequired();
        builder.Property(l => l.Erro).HasMaxLength(300);
        // Cancelar e enviar ao mesmo tempo: perde quem gravar depois.
        builder.Property(l => l.Estado).IsConcurrencyToken();
        builder.HasIndex(l => new { l.Estado, l.ProximaTentativaEm });
        builder.HasIndex(l => l.ProjetoId);
        builder.HasOne<Projeto>().WithMany().HasForeignKey(l => l.ProjetoId).OnDelete(DeleteBehavior.Cascade);
    }
}
