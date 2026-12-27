using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.ToTable("order_items", t =>
        {
            t.HasCheckConstraint("chk_order_items_unit_price", "unit_price >= 0");
            t.HasCheckConstraint("chk_order_items_original_price", "original_unit_price >= 0");
            t.HasCheckConstraint("chk_order_items_quantity_positive", "quantity > 0");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.ProductNameSnapshot).HasMaxLength(255).IsRequired();
        builder.Property(x => x.SkuCodeSnapshot).HasMaxLength(100).IsRequired();
        builder.Property(x => x.AttributesSnapshot)
            .HasColumnType("jsonb")
            .HasDefaultValueSql("'{}'::jsonb")
            .IsRequired();

        builder.Property(x => x.UnitPrice).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.OriginalUnitPrice).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.LineTotal)
            .HasColumnType("numeric(18,2)")
            .HasComputedColumnSql("unit_price * quantity", stored: true);

        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");

        builder.HasIndex(x => new { x.OrderId, x.SkuId })
            .IsUnique()
            .HasDatabaseName("uq_order_items_order_sku");

        builder.HasIndex(x => x.OrderId)
            .HasDatabaseName("idx_order_items_order_id");

        builder.HasIndex(x => x.SkuId)
            .HasDatabaseName("idx_order_items_sku_id");

        builder.HasIndex(x => x.FlashSaleItemId)
            .HasFilter("flash_sale_item_id IS NOT NULL")
            .HasDatabaseName("idx_order_items_flash_sale_item_id");

        builder.HasOne(x => x.Order)
            .WithMany(o => o.Items)
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Sku)
            .WithMany()
            .HasForeignKey(x => x.SkuId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.FlashSaleItem)
            .WithMany()
            .HasForeignKey(x => x.FlashSaleItemId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
