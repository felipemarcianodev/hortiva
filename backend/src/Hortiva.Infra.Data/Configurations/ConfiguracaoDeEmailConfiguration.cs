using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class ConfiguracaoDeEmailConfiguration : IEntityTypeConfiguration<ConfiguracaoDeEmail>
{
    public void Configure(EntityTypeBuilder<ConfiguracaoDeEmail> builder)
    {
        builder.ToTable("configuracao_de_email");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();
        builder.Property(c => c.Servidor).HasMaxLength(ConfiguracaoDeEmail.TamanhoMaximo).IsRequired();
        builder.Property(c => c.Usuario).HasMaxLength(ConfiguracaoDeEmail.TamanhoMaximo);
        builder.Property(c => c.SenhaCifrada).HasMaxLength(4000);
        builder.Property(c => c.Remetente).HasMaxLength(ConfiguracaoDeEmail.TamanhoMaximo).IsRequired();
        builder.Property(c => c.NomeDoRemetente).HasMaxLength(ConfiguracaoDeEmail.TamanhoMaximo);
        builder.Property(c => c.Destinatario).HasMaxLength(ConfiguracaoDeEmail.TamanhoMaximo).IsRequired();
    }
}
