using FlashMart.Application.Features.Auth;
using FlashMart.Application.Features.Catalog;
using FlashMart.Application.Features.FlashSales;
using FlashMart.Application.Features.Orders;
using FlashMart.Application.Features.Payments;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace FlashMart.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ICatalogService, CatalogService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IFlashSaleService, FlashSaleService>();
        return services;
    }
}
