using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class RegistroDoCadernoConfiguration : IEntityTypeConfiguration<RegistroDoCaderno>
{
    public void Configure(EntityTypeBuilder<RegistroDoCaderno> builder)
    {
        builder.ToTable("registros_do_caderno");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();
        builder.Property(r => r.Ordem).UseIdentityAlwaysColumn();
        builder.Property(r => r.Texto).HasMaxLength(RegistroDoCaderno.TamanhoMaximoDoTexto);
        builder.Property(r => r.Motivo).HasMaxLength(RegistroDoCaderno.TamanhoMaximoDoMotivo);
        builder.Property(r => r.Url).HasMaxLength(RegistroDoCaderno.TamanhoMaximoDaUrl);
        builder.Property(r => r.PassoAnterior).HasMaxLength(Caderno.TamanhoMaximoDoPasso);
        builder.Property(r => r.PassoNovo).HasMaxLength(Caderno.TamanhoMaximoDoPasso);
        builder.Property(r => r.OrigemNome).HasMaxLength(60);
        builder.Property(r => r.DesfeitoEm).IsConcurrencyToken();
        builder.HasIndex(r => new { r.ProjetoId, r.Ordem });
        builder.HasOne<Projeto>().WithMany().HasForeignKey(r => r.ProjetoId).OnDelete(DeleteBehavior.Cascade);
    }
}
