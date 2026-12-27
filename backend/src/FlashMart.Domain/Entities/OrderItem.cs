using FlashMart.Domain.Common;

namespace FlashMart.Domain.Entities;

public class OrderItem : BaseEntity
{
    public Guid OrderId { get; set; }
    public Guid SkuId { get; set; }
    public Guid? FlashSaleItemId { get; set; }
    public string ProductNameSnapshot { get; set; } = string.Empty;
    public string SkuCodeSnapshot { get; set; } = string.Empty;
    public string AttributesSnapshot { get; set; } = "{}";
    public decimal UnitPrice { get; set; }
    public decimal OriginalUnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal { get; private set; }

    public Order Order { get; set; } = null!;
    public ProductSku Sku { get; set; } = null!;
    public FlashSaleItem? FlashSaleItem { get; set; }
}
