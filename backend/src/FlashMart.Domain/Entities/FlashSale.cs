using FlashMart.Domain.Common;
using FlashMart.Domain.Enums;

namespace FlashMart.Domain.Entities;

public class FlashSale : AuditableEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public FlashSaleStatus Status { get; set; } = FlashSaleStatus.Scheduled;

    public ICollection<FlashSaleItem> Items { get; set; } = [];
}
