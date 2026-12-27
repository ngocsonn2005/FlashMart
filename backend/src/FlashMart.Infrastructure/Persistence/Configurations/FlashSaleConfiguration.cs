using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class FlashSaleConfiguration : IEntityTypeConfiguration<FlashSale>
{
    public void Configure(EntityTypeBuilder<FlashSale> builder)
    {
        builder.ToTable("flash_sales", t =>
        {
            t.HasCheckConstraint("chk_flash_sales_status", "status IN ('draft', 'scheduled', 'active', 'ended', 'cancelled')");
            t.HasCheckConstraint("chk_flash_sales_time_range", "ends_at > starts_at");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.Name).HasMaxLength(255).IsRequired();
        builder.Property(x => x.Status)
            .HasMaxLength(20)
            .HasConversion(EnumConverters.FlashSaleStatusConverter)
            .HasDefaultValueSql("'scheduled'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.HasIndex(x => new { x.StartsAt, x.EndsAt })
            .HasFilter("status IN ('scheduled', 'active')")
            .HasDatabaseName("idx_flash_sales_active_window");
    }
}
