using FlashMart.Domain.Common;

namespace FlashMart.Domain.Entities;

public class FlashSaleItem : AuditableEntity, IConcurrencyToken
{
    public Guid FlashSaleId { get; set; }
    public Guid SkuId { get; set; }
    public decimal FlashPrice { get; set; }
    public int SaleStock { get; set; }
    public int SoldCount { get; set; }
    public int PerUserLimit { get; set; } = 1;
    public int Version { get; set; } = 1;

    public FlashSale FlashSale { get; set; } = null!;
    public ProductSku Sku { get; set; } = null!;

    public int RemainingStock => SaleStock - SoldCount;
}
