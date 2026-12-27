using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class FlashSaleItemConfiguration : IEntityTypeConfiguration<FlashSaleItem>
{
    public void Configure(EntityTypeBuilder<FlashSaleItem> builder)
    {
        builder.ToTable("flash_sale_items", t =>
        {
            t.HasCheckConstraint("chk_flash_sale_items_price_non_negative", "flash_price >= 0");
            t.HasCheckConstraint("chk_flash_sale_items_sale_stock_positive", "sale_stock > 0");
            t.HasCheckConstraint("chk_flash_sale_items_per_user_limit_positive", "per_user_limit > 0");
            t.HasCheckConstraint("chk_flash_sale_items_sold_valid", "sold_count >= 0 AND sold_count <= sale_stock");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.FlashPrice).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.SoldCount).HasDefaultValue(0).ValueGeneratedNever();
        builder.Property(x => x.PerUserLimit).HasDefaultValue(1).ValueGeneratedNever();

        builder.Property(x => x.Version)
            .HasDefaultValue(1)
            .ValueGeneratedNever()
            .IsConcurrencyToken();

        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.Ignore(x => x.RemainingStock);

        builder.HasIndex(x => new { x.FlashSaleId, x.SkuId })
            .IsUnique()
            .HasDatabaseName("uq_flash_sale_items_sale_sku");

        builder.HasIndex(x => x.SkuId)
            .HasDatabaseName("idx_flash_sale_items_sku_id");

        builder.HasOne(x => x.FlashSale)
            .WithMany(fs => fs.Items)
            .HasForeignKey(x => x.FlashSaleId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sku)
            .WithMany(s => s.FlashSaleItems)
            .HasForeignKey(x => x.SkuId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
