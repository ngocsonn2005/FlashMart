using FluentValidation;

namespace FlashMart.Application.Features.Payments;

public sealed class CreatePaymentIntentRequestValidator : AbstractValidator<CreatePaymentIntentRequest>
{
    public CreatePaymentIntentRequestValidator()
    {
        RuleFor(x => x.Provider)
            .MaximumLength(50)
            .When(x => !string.IsNullOrWhiteSpace(x.Provider));

        RuleFor(x => x.IdempotencyKey)
            .MaximumLength(128)
            .When(x => !string.IsNullOrWhiteSpace(x.IdempotencyKey));
    }
}

public sealed class PaymentWebhookPayloadValidator : AbstractValidator<PaymentWebhookPayload>
{
    public PaymentWebhookPayloadValidator()
    {
        RuleFor(x => x.Provider).NotEmpty().MaximumLength(50);
        RuleFor(x => x.ProviderTransactionId).NotEmpty().MaximumLength(255);
        RuleFor(x => x.OrderId).NotEmpty();
        RuleFor(x => x.Amount).GreaterThanOrEqualTo(0);
        RuleFor(x => x.EventStatus)
            .NotEmpty()
            .Must(s => s.Equals("succeeded", StringComparison.OrdinalIgnoreCase)
                    || s.Equals("failed", StringComparison.OrdinalIgnoreCase))
            .WithMessage("EventStatus must be either 'succeeded' or 'failed'.");
    }
}
