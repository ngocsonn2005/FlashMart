using FlashMart.Domain.Entities;
using FluentAssertions;
using Xunit;

namespace FlashMart.UnitTests;

public class DomainEntityTests
{
    [Fact]
    public void ProductSku_AvailableQuantity_ShouldReturnStockMinusReserved()
    {
        var sku = new ProductSku
        {
            StockQuantity = 100,
            ReservedQuantity = 15
        };

        sku.AvailableQuantity.Should().Be(85);
    }

    [Fact]
    public void FlashSaleItem_RemainingStock_ShouldReturnSaleStockMinusSoldCount()
    {
        var item = new FlashSaleItem
        {
            SaleStock = 50,
            SoldCount = 12
        };

        item.RemainingStock.Should().Be(38);
    }
}
