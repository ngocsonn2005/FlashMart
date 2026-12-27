using FlashMart.Application.Features.FlashSales;
using FlashMart.Application.Features.Orders;
using FlashMart.Application.Interfaces;
using FlashMart.Infrastructure.Redis;
using FluentAssertions;
using Xunit;

namespace FlashMart.UnitTests;

public class FlashSaleUnitTests
{
    [Theory]
    [InlineData(2, 5, FlashSaleReserveStatus.AlreadyReservedIdempotent, 5)]
    [InlineData(1, 4, FlashSaleReserveStatus.Reserved, 4)]
    [InlineData(0, 0, FlashSaleReserveStatus.SoldOut, 0)]
    [InlineData(-1, 3, FlashSaleReserveStatus.UserLimitExceeded, 3)]
    [InlineData(-2, 0, FlashSaleReserveStatus.NotWarmedUp, 0)]
    public void FlashSaleReserveLuaResult_FromLuaCode_ShouldMapAllExpectedCodes(
        long code,
        long remaining,
        FlashSaleReserveStatus expectedStatus,
        int expectedRemaining)
    {
        var result = FlashSaleReserveLuaResult.FromLuaCode(code, remaining);

        result.Status.Should().Be(expectedStatus);
        result.RemainingStock.Should().Be(expectedRemaining);
    }

    [Fact]
    public void FlashSaleReserveLuaResult_FromLuaCode_ShouldThrowOnUnknownCode()
    {
        var act = () => FlashSaleReserveLuaResult.FromLuaCode(-99, 0);
        act.Should().Throw<InvalidOperationException>();
    }

    [Fact]
    public void EmbeddedLuaScripts_ShouldBePresentInInfrastructureAssembly()
    {
        var resources = typeof(RedisStockService).Assembly.GetManifestResourceNames();

        resources.Should().Contain(r => r.EndsWith(".reserve_flash_sale.lua", StringComparison.OrdinalIgnoreCase));
        resources.Should().Contain(r => r.EndsWith(".release_flash_sale.lua", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void CreateFlashSaleRequestValidator_ShouldRejectInvalidTimeRangeAndDuplicateSkus()
    {
        var now = DateTimeOffset.UtcNow;
        var dupSku = Guid.CreateVersion7();

        var req = new CreateFlashSaleRequest(
            "Midnight Sale",
            null,
            StartsAt: now.AddHours(2),
            EndsAt: now.AddHours(1),
            Items:
            [
                new CreateFlashSaleItemRequest(dupSku, 1_000_000m, 10, 1),
                new CreateFlashSaleItemRequest(dupSku, 900_000m, 5, 1)
            ]);

        var result = new CreateFlashSaleRequestValidator().Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "EndsAt");
        result.Errors.Should().Contain(e => e.PropertyName == "Items");
    }

    [Fact]
    public void ReserveFlashSaleRequestValidator_ShouldRejectNonPositiveQuantity()
    {
        var req = new ReserveFlashSaleRequest(
            Quantity: 0,
            ShippingAddress: new ShippingAddressDto("Nguyen A", "0909123456", "123 Le Loi", "Ben Thanh", "Q1", "HCM"));

        var result = new ReserveFlashSaleRequestValidator().Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Quantity");
    }
}
