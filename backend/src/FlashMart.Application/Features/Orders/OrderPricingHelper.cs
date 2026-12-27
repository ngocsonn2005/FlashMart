using System.Security.Cryptography;
using FlashMart.Domain.Entities;

namespace FlashMart.Application.Features.Orders;

public static class OrderPricingHelper
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public static string GenerateOrderNumber(DateTimeOffset timestamp)
    {
        Span<char> suffix = stackalloc char[8];
        Span<byte> randomBytes = stackalloc byte[8];
        RandomNumberGenerator.Fill(randomBytes);

        for (var i = 0; i < suffix.Length; i++)
        {
            suffix[i] = Alphabet[randomBytes[i] % Alphabet.Length];
        }

        return $"FM-{timestamp:yyyyMMdd}-{new string(suffix)}";
    }

    public static (IReadOnlyList<OrderItem> Items, decimal TotalAmount) BuildOrderItemsSnapshot(
        Guid orderId,
        IReadOnlyList<(ProductSku Sku, int Quantity, decimal? OverrideUnitPrice, Guid? FlashSaleItemId)> lines,
        DateTimeOffset now)
    {
        var orderItems = new List<OrderItem>(lines.Count);
        decimal totalAmount = 0m;

        foreach (var (sku, quantity, overrideUnitPrice, flashSaleItemId) in lines)
        {
            if (quantity <= 0)
            {
                throw new ArgumentOutOfRangeException(nameof(lines), "Quantity must be greater than zero.");
            }

            var unitPrice = overrideUnitPrice ?? sku.Price;
            var originalUnitPrice = sku.OriginalPrice ?? sku.Price;

            orderItems.Add(new OrderItem
            {
                Id = Guid.CreateVersion7(),
                OrderId = orderId,
                SkuId = sku.Id,
                FlashSaleItemId = flashSaleItemId,
                ProductNameSnapshot = sku.Product.Name,
                SkuCodeSnapshot = sku.SkuCode,
                AttributesSnapshot = string.IsNullOrWhiteSpace(sku.Attributes) ? "{}" : sku.Attributes,
                UnitPrice = unitPrice,
                OriginalUnitPrice = originalUnitPrice,
                Quantity = quantity,
                CreatedAt = now
            });

            totalAmount += unitPrice * quantity;
        }

        return (orderItems, totalAmount);
    }
}
