using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("orders", t =>
        {
            t.HasCheckConstraint("chk_orders_status", "status IN ('pending_payment', 'paid', 'cancelled', 'expired')");
            t.HasCheckConstraint("chk_orders_total_non_negative", "total_amount >= 0");
            t.HasCheckConstraint("chk_orders_expires_after_created", "expires_at > created_at");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.OrderNumber).HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status)
            .HasMaxLength(30)
            .HasConversion(EnumConverters.OrderStatusConverter)
            .HasDefaultValueSql("'pending_payment'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.TotalAmount).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.Currency)
            .HasColumnType("char(3)")
            .HasDefaultValueSql("'VND'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.IdempotencyKey).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ShippingAddress).HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CancelReason).HasMaxLength(255);

        builder.Property(x => x.Version)
            .HasDefaultValue(1)
            .ValueGeneratedNever()
            .IsConcurrencyToken();

        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.HasIndex(x => x.OrderNumber)
            .IsUnique()
            .HasDatabaseName("uq_orders_order_number");

        builder.HasIndex(x => new { x.UserId, x.IdempotencyKey })
            .IsUnique()
            .HasDatabaseName("uq_orders_user_idempotency");

        builder.HasIndex(x => new { x.UserId, x.CreatedAt })
            .IsDescending(false, true)
            .HasDatabaseName("idx_orders_user_created");

        builder.HasIndex(x => x.ExpiresAt)
            .HasFilter("status = 'pending_payment'")
            .HasDatabaseName("idx_orders_pending_expiration");

        builder.HasOne(x => x.User)
            .WithMany(u => u.Orders)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
