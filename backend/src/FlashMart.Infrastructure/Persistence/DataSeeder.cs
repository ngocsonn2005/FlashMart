using FlashMart.Application.Interfaces;
using FlashMart.Domain.Entities;
using FlashMart.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace FlashMart.Infrastructure.Persistence;

public sealed class DataSeeder(
    AppDbContext dbContext,
    IPasswordHasherService passwordHasher,
    ILogger<DataSeeder> logger)
{
    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await SeedUsersAsync(cancellationToken);
        await SeedCatalogAsync(cancellationToken);
    }

    private async Task SeedUsersAsync(CancellationToken cancellationToken)
    {
        if (await dbContext.Users.AnyAsync(cancellationToken))
        {
            return;
        }

        var admin = new User
        {
            Email = "admin@flashmart.dev",
            FullName = "FlashMart Admin",
            Phone = "0900000001",
            Role = UserRole.Admin,
            IsActive = true
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, "Admin@123456");

        var customer = new User
        {
            Email = "customer@flashmart.dev",
            FullName = "Nguyen Van Customer",
            Phone = "0900000002",
            Role = UserRole.Customer,
            IsActive = true
        };
        customer.PasswordHash = passwordHasher.HashPassword(customer, "Customer@123456");

        dbContext.Users.AddRange(admin, customer);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Seeded default admin and customer accounts.");
    }

    private async Task SeedCatalogAsync(CancellationToken cancellationToken)
    {
        if (await dbContext.Products.AnyAsync(cancellationToken))
        {
            return;
        }

        var products = new List<Product>
        {
            new()
            {
                Name = "iPhone 16 Pro Max",
                Slug = "iphone-16-pro-max",
                Description = "Flagship titanium smartphone with A18 Pro chip and 5x telephoto camera.",
                Category = "Smartphones",
                Brand = "Apple",
                ThumbnailUrl = "https://images.unsplash.com/photo-1702184117235-56002cb13663?auto=format&fit=crop&w=900&q=85",
                Status = ProductStatus.Active,
                Skus =
                [
                    new ProductSku
                    {
                        SkuCode = "IP16PM-256-DESERT",
                        Attributes = """{"color":"Desert Titanium","storage":"256GB"}""",
                        Price = 32990000m,
                        OriginalPrice = 34990000m,
                        StockQuantity = 120
                    },
                    new ProductSku
                    {
                        SkuCode = "IP16PM-512-NATURAL",
                        Attributes = """{"color":"Natural Titanium","storage":"512GB"}""",
                        Price = 38990000m,
                        OriginalPrice = 40990000m,
                        StockQuantity = 60
                    },
                    new ProductSku
                    {
                        SkuCode = "IP16PM-1TB-BLACK",
                        Attributes = """{"color":"Black Titanium","storage":"1TB"}""",
                        Price = 44990000m,
                        OriginalPrice = 46990000m,
                        StockQuantity = 25
                    }
                ]
            },
            new()
            {
                Name = "Samsung Galaxy S25 Ultra",
                Slug = "samsung-galaxy-s25-ultra",
                Description = "Titanium Android flagship with Snapdragon 8 Elite and integrated S-Pen.",
                Category = "Smartphones",
                Brand = "Samsung",
                ThumbnailUrl = "https://images.unsplash.com/photo-1662947995689-ec5165848ad0?auto=format&fit=crop&w=900&q=85",
                Status = ProductStatus.Active,
                Skus =
                [
                    new ProductSku
                    {
                        SkuCode = "S25U-256-GRAY",
                        Attributes = """{"color":"Titanium Gray","storage":"256GB"}""",
                        Price = 29990000m,
                        OriginalPrice = 33990000m,
                        StockQuantity = 95
                    },
                    new ProductSku
                    {
                        SkuCode = "S25U-512-BLACK",
                        Attributes = """{"color":"Titanium Black","storage":"512GB"}""",
                        Price = 33490000m,
                        OriginalPrice = 37490000m,
                        StockQuantity = 50
                    },
                    new ProductSku
                    {
                        SkuCode = "S25U-1TB-SILVERBLUE",
                        Attributes = """{"color":"Titanium Silverblue","storage":"1TB"}""",
                        Price = 39990000m,
                        OriginalPrice = 44790000m,
                        StockQuantity = 20
                    }
                ]
            },
            new()
            {
                Name = "MacBook Pro 14 M4 Pro",
                Slug = "macbook-pro-14-m4-pro",
                Description = "Liquid Retina XDR 14-inch workstation laptop powered by Apple M4 Pro.",
                Category = "Laptops",
                Brand = "Apple",
                ThumbnailUrl = "https://images.unsplash.com/photo-1535957998253-26ae1ef29506?auto=format&fit=crop&w=900&q=85",
                Status = ProductStatus.Active,
                Skus =
                [
                    new ProductSku
                    {
                        SkuCode = "MBP14-M4P-24-512-BLK",
                        Attributes = """{"color":"Space Black","ram":"24GB","storage":"512GB"}""",
                        Price = 48990000m,
                        OriginalPrice = 50990000m,
                        StockQuantity = 40
                    },
                    new ProductSku
                    {
                        SkuCode = "MBP14-M4P-48-1TB-SLV",
                        Attributes = """{"color":"Silver","ram":"48GB","storage":"1TB"}""",
                        Price = 61990000m,
                        OriginalPrice = 64990000m,
                        StockQuantity = 15
                    }
                ]
            },
            new()
            {
                Name = "Sony WH-1000XM5 Wireless",
                Slug = "sony-wh-1000xm5",
                Description = "Industry-leading noise cancelling over-ear headphones with 30-hour battery.",
                Category = "Audio",
                Brand = "Sony",
                ThumbnailUrl = "https://images.unsplash.com/photo-1591105866700-cb5d708ccd93?auto=format&fit=crop&w=900&q=85",
                Status = ProductStatus.Active,
                Skus =
                [
                    new ProductSku
                    {
                        SkuCode = "SONY-XM5-BLK",
                        Attributes = """{"color":"Midnight Black","connectivity":"Bluetooth 5.2"}""",
                        Price = 6990000m,
                        OriginalPrice = 8490000m,
                        StockQuantity = 150
                    },
                    new ProductSku
                    {
                        SkuCode = "SONY-XM5-SLV",
                        Attributes = """{"color":"Platinum Silver","connectivity":"Bluetooth 5.2"}""",
                        Price = 6990000m,
                        OriginalPrice = 8490000m,
                        StockQuantity = 110
                    }
                ]
            },
            new()
            {
                Name = "Keychron Q1 Pro Mechanical Keyboard",
                Slug = "keychron-q1-pro",
                Description = "Full CNC aluminum QMK/VIA wireless custom mechanical keyboard (75% layout).",
                Category = "Accessories",
                Brand = "Keychron",
                ThumbnailUrl = "https://images.unsplash.com/photo-1673431738089-c4fc9c2e96a7?auto=format&fit=crop&w=900&q=85",
                Status = ProductStatus.Active,
                Skus =
                [
                    new ProductSku
                    {
                        SkuCode = "KC-Q1PRO-BLK-RED",
                        Attributes = """{"color":"Carbon Black","switch":"K Pro Red"}""",
                        Price = 4490000m,
                        OriginalPrice = 4990000m,
                        StockQuantity = 80
                    },
                    new ProductSku
                    {
                        SkuCode = "KC-Q1PRO-WHT-BANANA",
                        Attributes = """{"color":"Shell White","switch":"K Pro Banana"}""",
                        Price = 4590000m,
                        OriginalPrice = 4990000m,
                        StockQuantity = 65
                    }
                ]
            }
        };

        dbContext.Products.AddRange(products);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Seeded {ProductCount} products with {SkuCount} SKUs.",
            products.Count,
            products.Sum(p => p.Skus.Count));
    }
}
