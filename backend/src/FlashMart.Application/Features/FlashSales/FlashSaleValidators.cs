using FlashMart.Application.Features.Orders;
using FluentValidation;

namespace FlashMart.Application.Features.FlashSales;

public sealed class CreateFlashSaleItemRequestValidator : AbstractValidator<CreateFlashSaleItemRequest>
{
    public CreateFlashSaleItemRequestValidator()
    {
        RuleFor(x => x.SkuId).NotEmpty();
        RuleFor(x => x.FlashPrice).GreaterThanOrEqualTo(0);
        RuleFor(x => x.SaleStock).GreaterThan(0);
        RuleFor(x => x.PerUserLimit).GreaterThan(0).LessThanOrEqualTo(50);
    }
}

public sealed class CreateFlashSaleRequestValidator : AbstractValidator<CreateFlashSaleRequest>
{
    public CreateFlashSaleRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(255);
        RuleFor(x => x.EndsAt)
            .GreaterThan(x => x.StartsAt)
            .WithMessage("EndsAt must be after StartsAt.");

        RuleFor(x => x.Items)
            .NotEmpty()
            .WithMessage("Flash sale must contain at least one item.")
            .Must(items => items.Select(i => i.SkuId).Distinct().Count() == items.Count)
            .WithMessage("Duplicate SKU IDs are not allowed in the same flash sale.");

        RuleForEach(x => x.Items).SetValidator(new CreateFlashSaleItemRequestValidator());
    }
}

public sealed class ReserveFlashSaleRequestValidator : AbstractValidator<ReserveFlashSaleRequest>
{
    public ReserveFlashSaleRequestValidator()
    {
        RuleFor(x => x.Quantity).GreaterThan(0).LessThanOrEqualTo(50);
        RuleFor(x => x.ShippingAddress)
            .NotNull()
            .SetValidator(new ShippingAddressDtoValidator());
        RuleFor(x => x.IdempotencyKey)
            .MaximumLength(128)
            .When(x => !string.IsNullOrWhiteSpace(x.IdempotencyKey));
    }
}
