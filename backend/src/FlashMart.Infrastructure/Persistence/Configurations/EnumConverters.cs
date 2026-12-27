using FlashMart.Domain.Enums;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace FlashMart.Infrastructure.Persistence.Configurations;

internal static class EnumConverters
{
    public static readonly ValueConverter<UserRole, string> UserRoleConverter =
        new(v => ToDb(v), v => ParseUserRole(v));

    public static readonly ValueConverter<ProductStatus, string> ProductStatusConverter =
        new(v => ToDb(v), v => ParseProductStatus(v));

    public static readonly ValueConverter<FlashSaleStatus, string> FlashSaleStatusConverter =
        new(v => ToDb(v), v => ParseFlashSaleStatus(v));

    public static readonly ValueConverter<OrderStatus, string> OrderStatusConverter =
        new(v => ToDb(v), v => ParseOrderStatus(v));

    public static readonly ValueConverter<PaymentStatus, string> PaymentStatusConverter =
        new(v => ToDb(v), v => ParsePaymentStatus(v));

    private static string ToDb(UserRole value) => value switch
    {
        UserRole.Customer => "customer",
        UserRole.Admin => "admin",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static UserRole ParseUserRole(string value) => value switch
    {
        "customer" => UserRole.Customer,
        "admin" => UserRole.Admin,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static string ToDb(ProductStatus value) => value switch
    {
        ProductStatus.Draft => "draft",
        ProductStatus.Active => "active",
        ProductStatus.Archived => "archived",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static ProductStatus ParseProductStatus(string value) => value switch
    {
        "draft" => ProductStatus.Draft,
        "active" => ProductStatus.Active,
        "archived" => ProductStatus.Archived,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static string ToDb(FlashSaleStatus value) => value switch
    {
        FlashSaleStatus.Draft => "draft",
        FlashSaleStatus.Scheduled => "scheduled",
        FlashSaleStatus.Active => "active",
        FlashSaleStatus.Ended => "ended",
        FlashSaleStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static FlashSaleStatus ParseFlashSaleStatus(string value) => value switch
    {
        "draft" => FlashSaleStatus.Draft,
        "scheduled" => FlashSaleStatus.Scheduled,
        "active" => FlashSaleStatus.Active,
        "ended" => FlashSaleStatus.Ended,
        "cancelled" => FlashSaleStatus.Cancelled,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static string ToDb(OrderStatus value) => value switch
    {
        OrderStatus.PendingPayment => "pending_payment",
        OrderStatus.Paid => "paid",
        OrderStatus.Cancelled => "cancelled",
        OrderStatus.Expired => "expired",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static OrderStatus ParseOrderStatus(string value) => value switch
    {
        "pending_payment" => OrderStatus.PendingPayment,
        "paid" => OrderStatus.Paid,
        "cancelled" => OrderStatus.Cancelled,
        "expired" => OrderStatus.Expired,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static string ToDb(PaymentStatus value) => value switch
    {
        PaymentStatus.Pending => "pending",
        PaymentStatus.Succeeded => "succeeded",
        PaymentStatus.Failed => "failed",
        PaymentStatus.Refunded => "refunded",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    private static PaymentStatus ParsePaymentStatus(string value) => value switch
    {
        "pending" => PaymentStatus.Pending,
        "succeeded" => PaymentStatus.Succeeded,
        "failed" => PaymentStatus.Failed,
        "refunded" => PaymentStatus.Refunded,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };
}
