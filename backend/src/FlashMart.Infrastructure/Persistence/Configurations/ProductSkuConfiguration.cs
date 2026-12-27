using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class ProductSkuConfiguration : IEntityTypeConfiguration<ProductSku>
{
    public void Configure(EntityTypeBuilder<ProductSku> builder)
    {
        builder.ToTable("product_skus", t =>
        {
            t.HasCheckConstraint("chk_product_skus_price_non_negative", "price >= 0");
            t.HasCheckConstraint("chk_product_skus_original_price", "original_price IS NULL OR original_price >= price");
            t.HasCheckConstraint("chk_product_skus_stock_non_negative", "stock_quantity >= 0");
            t.HasCheckConstraint("chk_product_skus_reserved_valid", "reserved_quantity >= 0 AND reserved_quantity <= stock_quantity");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.SkuCode).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Attributes)
            .HasColumnType("jsonb")
            .HasDefaultValueSql("'{}'::jsonb")
            .IsRequired();

        builder.Property(x => x.Price).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.OriginalPrice).HasColumnType("numeric(18,2)");

        builder.Property(x => x.StockQuantity).HasDefaultValue(0).ValueGeneratedNever();
        builder.Property(x => x.ReservedQuantity).HasDefaultValue(0).ValueGeneratedNever();

        builder.Property(x => x.Version)
            .HasDefaultValue(1)
            .ValueGeneratedNever()
            .IsConcurrencyToken();

        builder.Property(x => x.IsActive).HasDefaultValue(true).ValueGeneratedNever();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.Ignore(x => x.AvailableQuantity);

        builder.HasIndex(x => x.SkuCode)
            .IsUnique()
            .HasDatabaseName("uq_product_skus_sku_code");

        builder.HasIndex(x => x.ProductId)
            .HasDatabaseName("idx_product_skus_product_id");

        builder.HasIndex(x => x.Attributes)
            .HasMethod("gin")
            .HasDatabaseName("idx_product_skus_attributes_gin");

        builder.HasOne(x => x.Product)
            .WithMany(p => p.Skus)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
