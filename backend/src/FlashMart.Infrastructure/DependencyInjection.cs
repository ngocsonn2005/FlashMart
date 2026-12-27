using System.Data;
using System.Globalization;
using FlashMart.Application.Common;
using FlashMart.Application.Interfaces;
using FlashMart.Infrastructure.Auth;
using FlashMart.Infrastructure.BackgroundJobs;
using FlashMart.Infrastructure.Messaging.Consumers;
using FlashMart.Infrastructure.Payments;
using FlashMart.Infrastructure.Persistence;
using FlashMart.Infrastructure.Redis;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using StackExchange.Redis;

namespace FlashMart.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var pgConnectionString = BuildPostgresConnectionString(configuration);

        services.AddDbContext<AppDbContext>(options =>
        {
            options.UseNpgsql(pgConnectionString, npgsql =>
            {
                npgsql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName);
                npgsql.EnableRetryOnFailure(maxRetryCount: 3);
            })
            .UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());
        services.AddScoped<ITransactionExecutor, EfTransactionExecutor>();
        services.AddScoped<IStockOperations, PostgresStockOperations>();
        services.AddSingleton<IDbExceptionClassifier, PostgresDbExceptionClassifier>();
        services.AddScoped<DataSeeder>();
        services.AddScoped<OrderExpirationProcessor>();
        services.AddHostedService<OrderExpirationWorker>();

        services.Configure<OrderPaymentOptions>(opts =>
        {
            opts.OrderPaymentExpirationMinutes = int.Parse(
                configuration["ORDER_PAYMENT_EXPIRATION_MINUTES"] ?? "15",
                CultureInfo.InvariantCulture);
            opts.FlashSalePaymentExpirationMinutes = int.Parse(
                configuration["FLASH_SALE_PAYMENT_EXPIRATION_MINUTES"] ?? "10",
                CultureInfo.InvariantCulture);
            opts.PaymentWebhookSecret =
                configuration["PAYMENT_WEBHOOK_SECRET"]
                ?? configuration["Payments:WebhookSecret"]
                ?? throw new InvalidOperationException("PAYMENT_WEBHOOK_SECRET is not configured.");
            opts.ExpirationWorkerIntervalSeconds = int.Parse(
                configuration["ORDER_EXPIRATION_WORKER_INTERVAL_SECONDS"] ?? "30",
                CultureInfo.InvariantCulture);
        });

        services.AddSingleton<IHmacSignatureVerifier, HmacSignatureVerifier>();

        services.Configure<JwtOptions>(opts =>
        {
            opts.Issuer = configuration["JWT_ISSUER"] ?? configuration["Jwt:Issuer"] ?? "FlashMart.Api";
            opts.Audience = configuration["JWT_AUDIENCE"] ?? configuration["Jwt:Audience"] ?? "FlashMart.Web";
            opts.SecretKey = configuration["JWT_SECRET_KEY"] ?? configuration["Jwt:SecretKey"]
                ?? throw new InvalidOperationException("JWT_SECRET_KEY is not configured.");
            opts.AccessTokenMinutes = int.Parse(
                configuration["JWT_ACCESS_TOKEN_MINUTES"] ?? configuration["Jwt:AccessTokenMinutes"] ?? "15",
                CultureInfo.InvariantCulture);
            opts.RefreshTokenDays = int.Parse(
                configuration["JWT_REFRESH_TOKEN_DAYS"] ?? configuration["Jwt:RefreshTokenDays"] ?? "7",
                CultureInfo.InvariantCulture);
        });

        services.AddSingleton<IPasswordHasherService, PasswordHasherService>();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();

        var redisConnectionString = BuildRedisConnectionString(configuration);
        services.AddSingleton<IConnectionMultiplexer>(_ =>
            ConnectionMultiplexer.Connect(redisConnectionString));
        services.AddSingleton<ICacheService, RedisCacheService>();
        services.AddSingleton<IRedisStockService, RedisStockService>();

        services.AddMassTransit(x =>
        {
            x.SetKebabCaseEndpointNameFormatter();

            x.AddConsumer<CreateFlashSaleOrderConsumer>();
            x.AddConsumer<ReleaseFlashSaleStockConsumer>();

            x.AddEntityFrameworkOutbox<AppDbContext>(o =>
            {
                o.UsePostgres();
                o.IsolationLevel = IsolationLevel.ReadCommitted;
                o.UseBusOutbox();
                o.QueryDelay = TimeSpan.FromSeconds(1);
            });

            // Enable EF Core Inbox + Outbox on every receive endpoint (idempotent consumers)
            x.AddConfigureEndpointsCallback((context, _, cfg) =>
            {
                cfg.UseMessageRetry(r => r.Intervals(
                    TimeSpan.FromMilliseconds(200),
                    TimeSpan.FromMilliseconds(500),
                    TimeSpan.FromSeconds(1)));
                cfg.UseEntityFrameworkOutbox<AppDbContext>(context);
            });

            x.UsingRabbitMq((context, cfg) =>
            {
                var host = configuration["RABBITMQ_HOST"] ?? configuration["RabbitMq:Host"] ?? "localhost";
                var port = ushort.Parse(
                    configuration["RABBITMQ_AMQP_PORT"] ?? configuration["RabbitMq:Port"] ?? "5672",
                    CultureInfo.InvariantCulture);
                var vhost = configuration["RABBITMQ_VHOST"] ?? configuration["RabbitMq:VirtualHost"] ?? "flashmart";
                var user = configuration["RABBITMQ_USER"] ?? configuration["RabbitMq:Username"] ?? "flashmart";
                var pass = configuration["RABBITMQ_PASSWORD"] ?? configuration["RabbitMq:Password"] ?? "flashmart_rabbit_password";

                cfg.Host(host, port, vhost, h =>
                {
                    h.Username(user);
                    h.Password(pass);
                });

                cfg.ConfigureEndpoints(context);
            });
        });

        return services;
    }

    public static string BuildPostgresConnectionString(IConfiguration configuration)
    {
        var explicitConn = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(explicitConn))
        {
            return explicitConn;
        }

        var host = configuration["POSTGRES_HOST"] ?? "localhost";
        var port = configuration["POSTGRES_PORT"] ?? "5434";
        var db = configuration["POSTGRES_DB"] ?? "flashmart_db";
        var user = configuration["POSTGRES_USER"] ?? "flashmart";
        var password = configuration["POSTGRES_PASSWORD"] ?? "flashmart_dev_password";

        return $"Host={host};Port={port};Database={db};Username={user};Password={password};Include Error Detail=true";
    }

    private static string BuildRedisConnectionString(IConfiguration configuration)
    {
        var explicitConn = configuration.GetConnectionString("Redis");
        if (!string.IsNullOrWhiteSpace(explicitConn))
        {
            return explicitConn;
        }

        var host = configuration["REDIS_HOST"] ?? "localhost";
        var port = configuration["REDIS_PORT"] ?? "6380";
        var password = configuration["REDIS_PASSWORD"] ?? "flashmart_redis_password";

        return $"{host}:{port},password={password},abortConnect=false";
    }
}
