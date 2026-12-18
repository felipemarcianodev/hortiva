using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Hortiva.Infra.Data.Context;

/// <summary>Usado só pelo dotnet ef para gerar migrations, sem subir a API.</summary>
public class HortivaDbContextFactory : IDesignTimeDbContextFactory<HortivaDbContext>
{
    public HortivaDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<HortivaDbContext>()
            .UseNpgsql("Host=localhost;Port=5433;Database=hortiva;Username=hortiva;Password=hortiva",
                npgsql => npgsql.MigrationsAssembly(typeof(HortivaDbContext).Assembly.GetName().Name))
            .UseSnakeCaseNamingConvention()
            .Options;
        return new HortivaDbContext(options);
    }
}
