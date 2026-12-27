using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace FlashMart.Infrastructure.Persistence;

public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var host = Environment.GetEnvironmentVariable("POSTGRES_HOST") ?? "localhost";
        var port = Environment.GetEnvironmentVariable("POSTGRES_PORT") ?? "5434";
        var db = Environment.GetEnvironmentVariable("POSTGRES_DB") ?? "flashmart_db";
        var user = Environment.GetEnvironmentVariable("POSTGRES_USER") ?? "flashmart";
        var password = Environment.GetEnvironmentVariable("POSTGRES_PASSWORD") ?? "flashmart_dev_password";

        var connectionString =
            $"Host={host};Port={port};Database={db};Username={user};Password={password};Include Error Detail=true";

        var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();
        optionsBuilder.UseNpgsql(connectionString, npgsql =>
            npgsql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName))
            .UseSnakeCaseNamingConvention();

        return new AppDbContext(optionsBuilder.Options);
    }
}
