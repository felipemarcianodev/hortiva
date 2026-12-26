using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class ChamadaDeAgenteConfiguration : IEntityTypeConfiguration<ChamadaDeAgente>
{
    public void Configure(EntityTypeBuilder<ChamadaDeAgente> builder)
    {
        builder.ToTable("chamadas_de_agente");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.TokenNome).HasMaxLength(TokenDeAgente.NomeMaximo).IsRequired();
        builder.Property(c => c.Ferramenta).HasMaxLength(60).IsRequired();
        builder.Property(c => c.Mensagem).HasMaxLength(ChamadaDeAgente.TamanhoMaximoDaMensagem);
        builder.HasIndex(c => new { c.TokenId, c.CriadoEm });
        builder.HasOne<TokenDeAgente>().WithMany().HasForeignKey(c => c.TokenId).OnDelete(DeleteBehavior.Cascade);
    }
}
