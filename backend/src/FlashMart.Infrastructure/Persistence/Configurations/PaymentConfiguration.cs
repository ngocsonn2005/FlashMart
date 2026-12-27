using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.ToTable("payments", t =>
        {
            t.HasCheckConstraint("chk_payments_amount_non_negative", "amount >= 0");
            t.HasCheckConstraint("chk_payments_status", "status IN ('pending', 'succeeded', 'failed', 'refunded')");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.Provider).HasMaxLength(50).IsRequired();
        builder.Property(x => x.IdempotencyKey).HasMaxLength(128).IsRequired();
        builder.Property(x => x.ProviderTransactionId).HasMaxLength(255);

        builder.Property(x => x.Amount).HasColumnType("numeric(18,2)").IsRequired();
        builder.Property(x => x.Currency)
            .HasColumnType("char(3)")
            .HasDefaultValueSql("'VND'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.Status)
            .HasMaxLength(30)
            .HasConversion(EnumConverters.PaymentStatusConverter)
            .HasDefaultValueSql("'pending'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.RawWebhookPayload).HasColumnType("jsonb");
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.HasIndex(x => x.IdempotencyKey)
            .IsUnique()
            .HasDatabaseName("uq_payments_idempotency_key");

        builder.HasIndex(x => x.ProviderTransactionId)
            .IsUnique()
            .HasDatabaseName("uq_payments_provider_tx_id");

        builder.HasIndex(x => x.OrderId, "idx_payments_order_id")
            .HasDatabaseName("idx_payments_order_id");

        builder.HasIndex(x => x.OrderId, "uq_payments_one_succeeded_per_order")
            .HasDatabaseName("uq_payments_one_succeeded_per_order")
            .IsUnique()
            .HasFilter("status = 'succeeded'");

        builder.HasOne(x => x.Order)
            .WithMany(o => o.Payments)
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
