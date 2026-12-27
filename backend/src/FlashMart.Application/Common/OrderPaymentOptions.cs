namespace FlashMart.Application.Common;

public sealed class OrderPaymentOptions
{
    public int OrderPaymentExpirationMinutes { get; set; } = 15;
    public int FlashSalePaymentExpirationMinutes { get; set; } = 10;
    public string PaymentWebhookSecret { get; set; } = string.Empty;
    public int ExpirationWorkerIntervalSeconds { get; set; } = 30;
}
