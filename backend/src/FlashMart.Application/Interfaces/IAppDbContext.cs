using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FlashMart.Application.Interfaces;

public interface IAppDbContext
{
    DbSet<User> Users { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<Product> Products { get; }
    DbSet<ProductSku> ProductSkus { get; }
    DbSet<FlashSale> FlashSales { get; }
    DbSet<FlashSaleItem> FlashSaleItems { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }
    DbSet<Payment> Payments { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
