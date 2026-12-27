namespace FlashMart.Domain.Enums;

public enum UserRole
{
    Customer,
    Admin
}

public enum ProductStatus
{
    Draft,
    Active,
    Archived
}

public enum FlashSaleStatus
{
    Draft,
    Scheduled,
    Active,
    Ended,
    Cancelled
}

public enum OrderStatus
{
    PendingPayment,
    Paid,
    Cancelled,
    Expired
}

public enum PaymentStatus
{
    Pending,
    Succeeded,
    Failed,
    Refunded
}
