using Hortiva.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hortiva.Infra.Data.Configurations;

public class PreferenciasDoUsuarioConfiguration : IEntityTypeConfiguration<PreferenciasDoUsuario>
{
    public void Configure(EntityTypeBuilder<PreferenciasDoUsuario> builder)
    {
        builder.ToTable("preferencias_dos_usuarios");
        builder.HasKey(p => p.UsuarioId);
        builder.Property(p => p.UsuarioId).ValueGeneratedNever();
    }
}
