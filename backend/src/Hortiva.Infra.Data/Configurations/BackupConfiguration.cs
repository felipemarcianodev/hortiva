using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class BackupConfiguration : IEntityTypeConfiguration<ConfiguracaoDeBackup>, IEntityTypeConfiguration<ExecucaoDeBackup>
{
    public void Configure(EntityTypeBuilder<ConfiguracaoDeBackup> builder)
    {
        builder.ToTable("configuracao_de_backup");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();
        builder.Property(c => c.Horario).HasMaxLength(5).IsRequired();
        builder.Property(c => c.Endereco).HasMaxLength(200).IsRequired();
        builder.Property(c => c.Bucket).HasMaxLength(63).IsRequired();
        builder.Property(c => c.ChaveId).HasMaxLength(128).IsRequired();
        builder.Property(c => c.ChaveCifrada).HasMaxLength(4000).IsRequired();
        builder.Property(c => c.SenhaCifrada).HasMaxLength(4000).IsRequired();
    }

    public void Configure(EntityTypeBuilder<ExecucaoDeBackup> builder)
    {
        builder.ToTable("execucoes_de_backup");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();
        builder.Property(e => e.CopiaId).HasMaxLength(64);
        builder.Property(e => e.Motivo).HasMaxLength(ExecucaoDeBackup.TamanhoMaximoDoMotivo);
        builder.HasIndex(e => e.CriadaEm);
    }
}
