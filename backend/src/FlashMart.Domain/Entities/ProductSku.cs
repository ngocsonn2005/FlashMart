using FlashMart.Domain.Common;

namespace FlashMart.Domain.Entities;

public class ProductSku : AuditableEntity, IConcurrencyToken
{
    public Guid ProductId { get; set; }
    public string SkuCode { get; set; } = string.Empty;
    public string Attributes { get; set; } = "{}";
    public decimal Price { get; set; }
    public decimal? OriginalPrice { get; set; }
    public int StockQuantity { get; set; }
    public int ReservedQuantity { get; set; }
    public int Version { get; set; } = 1;
    public bool IsActive { get; set; } = true;

    public Product Product { get; set; } = null!;
    public ICollection<FlashSaleItem> FlashSaleItems { get; set; } = [];

    public int AvailableQuantity => StockQuantity - ReservedQuantity;
}
