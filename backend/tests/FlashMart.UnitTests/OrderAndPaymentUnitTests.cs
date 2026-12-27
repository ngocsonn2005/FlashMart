using FlashMart.Application.Common;
using FlashMart.Application.Features.Orders;
using FlashMart.Application.Features.Payments;
using FlashMart.Domain.Entities;
using FlashMart.Infrastructure.Payments;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Xunit;

namespace FlashMart.UnitTests;

public class OrderAndPaymentUnitTests
{
    [Fact]
    public void OrderPricingHelper_BuildOrderItemsSnapshot_ShouldComputeTotalsAndSnapshotsAccurately()
    {
        var orderId = Guid.CreateVersion7();
        var now = DateTimeOffset.UtcNow;

        var product1 = new Product { Name = "iPhone 16 Pro Max", Slug = "iphone-16-pro-max" };
        var sku1 = new ProductSku
        {
            Id = Guid.CreateVersion7(),
            Product = product1,
            SkuCode = "IP16PM-256",
            Attributes = """{"color":"Desert"}""",
            Price = 32_990_000m,
            OriginalPrice = 34_990_000m
        };

        var product2 = new Product { Name = "Sony WH-1000XM5", Slug = "sony-wh-1000xm5" };
        var sku2 = new ProductSku
        {
            Id = Guid.CreateVersion7(),
            Product = product2,
            SkuCode = "SONY-XM5-BLK",
            Attributes = """{"color":"Black"}""",
            Price = 6_990_000m,
            OriginalPrice = null
        };

        var (items, total) = OrderPricingHelper.BuildOrderItemsSnapshot(
            orderId,
            [
                (sku1, 2, null, null),
                (sku2, 1, 5_990_000m, Guid.CreateVersion7())
            ],
            now);

        items.Should().HaveCount(2);
        items[0].ProductNameSnapshot.Should().Be("iPhone 16 Pro Max");
        items[0].UnitPrice.Should().Be(32_990_000m);
        items[0].OriginalUnitPrice.Should().Be(34_990_000m);

        items[1].UnitPrice.Should().Be(5_990_000m);
        items[1].OriginalUnitPrice.Should().Be(6_990_000m);
        items[1].FlashSaleItemId.Should().NotBeNull();

        total.Should().Be((32_990_000m * 2) + 5_990_000m);
    }

    [Fact]
    public void OrderPricingHelper_GenerateOrderNumber_ShouldMatchExpectedPattern()
    {
        var ts = new DateTimeOffset(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);
        var number1 = OrderPricingHelper.GenerateOrderNumber(ts);
        var number2 = OrderPricingHelper.GenerateOrderNumber(ts);

        number1.Should().StartWith("FM-20261227-");
        number1.Length.Should().Be(20);
        number1.Should().NotBe(number2);
    }

    [Fact]
    public void HmacSignatureVerifier_ShouldVerifyValidAndRejectTamperedOrMissingSignatures()
    {
        var verifier = new HmacSignatureVerifier(Options.Create(new OrderPaymentOptions
        {
            PaymentWebhookSecret = "Test_Webhook_Secret_2026!"
        }));

        const string payload = """{"provider":"mock_pay","providerTransactionId":"tx_1","eventStatus":"succeeded","amount":100000}""";
        var signature = verifier.ComputeSignature(payload);

        verifier.Verify(payload, signature).Should().BeTrue();
        verifier.Verify(payload, $"sha256={signature}").Should().BeTrue();
        verifier.Verify(payload, signature.ToUpperInvariant()).Should().BeTrue();

        // Tampered body must fail
        var tampered = payload.Replace("100000", "1", StringComparison.Ordinal);
        verifier.Verify(tampered, signature).Should().BeFalse();

        // Invalid / missing signatures must fail
        verifier.Verify(payload, "deadbeef").Should().BeFalse();
        verifier.Verify(payload, null).Should().BeFalse();
        verifier.Verify(payload, string.Empty).Should().BeFalse();
    }

    [Fact]
    public void CreateOrderRequestValidator_ShouldRejectDuplicateSkuIds()
    {
        var dupSku = Guid.CreateVersion7();
        var req = new CreateOrderRequest(
            [
                new CreateOrderItemRequest(dupSku, 1),
                new CreateOrderItemRequest(dupSku, 2)
            ],
            new ShippingAddressDto("Nguyen A", "0909123456", "123 Le Loi", "Ben Thanh", "District 1", "Ho Chi Minh"));

        var result = new CreateOrderRequestValidator().Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Items");
    }

    [Fact]
    public void PaymentWebhookPayloadValidator_ShouldRejectInvalidEventStatus()
    {
        var payload = new PaymentWebhookPayload(
            "mock_pay",
            "tx_001",
            Guid.CreateVersion7(),
            null,
            "unknown_status",
            500_000m);

        var result = new PaymentWebhookPayloadValidator().Validate(payload);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "EventStatus");
    }
}
