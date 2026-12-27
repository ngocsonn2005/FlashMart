using FlashMart.Domain.Common;
using FlashMart.Domain.Enums;

namespace FlashMart.Domain.Entities;

public class Product : AuditableEntity
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Category { get; set; } = string.Empty;
    public string? Brand { get; set; }
    public string? ThumbnailUrl { get; set; }
    public ProductStatus Status { get; set; } = ProductStatus.Active;

    public ICollection<ProductSku> Skus { get; set; } = [];
}
