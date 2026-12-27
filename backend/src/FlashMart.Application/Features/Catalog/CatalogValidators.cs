using FluentValidation;

namespace FlashMart.Application.Features.Catalog;

public sealed class CreateSkuRequestValidator : AbstractValidator<CreateSkuRequest>
{
    public CreateSkuRequestValidator()
    {
        RuleFor(x => x.SkuCode)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.Price)
            .GreaterThanOrEqualTo(0);

        RuleFor(x => x.OriginalPrice)
            .GreaterThanOrEqualTo(x => x.Price)
            .When(x => x.OriginalPrice.HasValue)
            .WithMessage("Original price must be greater than or equal to price.");

        RuleFor(x => x.StockQuantity)
            .GreaterThanOrEqualTo(0);
    }
}

public sealed class CreateProductRequestValidator : AbstractValidator<CreateProductRequest>
{
    public CreateProductRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(255);

        RuleFor(x => x.Slug)
            .MaximumLength(255)
            .Matches("^[a-z0-9]+(?:-[a-z0-9]+)*$")
            .When(x => !string.IsNullOrWhiteSpace(x.Slug))
            .WithMessage("Slug must be lowercase kebab-case (letters, numbers, hyphens).");

        RuleFor(x => x.Category)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.Brand)
            .MaximumLength(100)
            .When(x => !string.IsNullOrWhiteSpace(x.Brand));

        RuleFor(x => x.ThumbnailUrl)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.ThumbnailUrl));

        RuleForEach(x => x.Skus!)
            .SetValidator(new CreateSkuRequestValidator())
            .When(x => x.Skus is not null);
    }
}

public sealed class UpdateProductRequestValidator : AbstractValidator<UpdateProductRequest>
{
    public UpdateProductRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(255);

        RuleFor(x => x.Slug)
            .MaximumLength(255)
            .Matches("^[a-z0-9]+(?:-[a-z0-9]+)*$")
            .When(x => !string.IsNullOrWhiteSpace(x.Slug))
            .WithMessage("Slug must be lowercase kebab-case (letters, numbers, hyphens).");

        RuleFor(x => x.Category)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.Brand)
            .MaximumLength(100)
            .When(x => !string.IsNullOrWhiteSpace(x.Brand));

        RuleFor(x => x.ThumbnailUrl)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.ThumbnailUrl));
    }
}

public sealed class UpdateSkuRequestValidator : AbstractValidator<UpdateSkuRequest>
{
    public UpdateSkuRequestValidator()
    {
        RuleFor(x => x.SkuCode)
            .NotEmpty()
            .MaximumLength(100)
            .When(x => x.SkuCode is not null);

        RuleFor(x => x.Price)
            .GreaterThanOrEqualTo(0)
            .When(x => x.Price.HasValue);

        RuleFor(x => x.StockQuantity)
            .GreaterThanOrEqualTo(0)
            .When(x => x.StockQuantity.HasValue);
    }
}
