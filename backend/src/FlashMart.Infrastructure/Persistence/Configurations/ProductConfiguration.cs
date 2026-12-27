using FlashMart.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FlashMart.Infrastructure.Persistence.Configurations;

public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("products", t =>
        {
            t.HasCheckConstraint("chk_products_status", "status IN ('draft', 'active', 'archived')");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");

        builder.Property(x => x.Name).HasMaxLength(255).IsRequired();
        builder.Property(x => x.Slug).HasMaxLength(255).IsRequired();
        builder.Property(x => x.Category).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Brand).HasMaxLength(100);
        builder.Property(x => x.ThumbnailUrl).HasMaxLength(500);

        builder.Property(x => x.Status)
            .HasMaxLength(20)
            .HasConversion(EnumConverters.ProductStatusConverter)
            .HasDefaultValueSql("'active'")
            .ValueGeneratedNever()
            .IsRequired();

        builder.Property(x => x.CreatedAt).HasDefaultValueSql("NOW()");
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("NOW()");

        builder.HasIndex(x => x.Slug)
            .IsUnique()
            .HasDatabaseName("uq_products_slug");

        builder.HasIndex(x => new { x.Category, x.Status })
            .HasDatabaseName("idx_products_category_status");

        builder.HasIndex(x => x.CreatedAt)
            .IsDescending()
            .HasDatabaseName("idx_products_created_at");
    }
}
