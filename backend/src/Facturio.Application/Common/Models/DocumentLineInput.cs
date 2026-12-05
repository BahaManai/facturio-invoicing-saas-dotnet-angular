using FluentValidation;

namespace Facturio.Application.Common.Models;

public sealed record DocumentLineInput(
    Guid? CatalogItemId,
    string? Description,
    decimal Quantity,
    decimal? UnitPrice = null,
    decimal? VatRate = null,
    decimal DiscountRate = 0m,
    string? Unit = null);

public sealed class DocumentLineInputValidator : AbstractValidator<DocumentLineInput>
{
    public DocumentLineInputValidator()
    {
        RuleFor(x => x.Quantity)
            .GreaterThan(0m).WithMessage("La quantité doit être strictement positive.");

        RuleFor(x => x.DiscountRate)
            .InclusiveBetween(0m, 100m).WithMessage("La remise doit être comprise entre 0 et 100 %.");

        RuleFor(x => x.VatRate)
            .InclusiveBetween(0m, 100m).WithMessage("Le taux de TVA doit être compris entre 0 et 100 %.")
            .When(x => x.VatRate.HasValue);

        RuleFor(x => x.UnitPrice)
            .GreaterThanOrEqualTo(0m).WithMessage("Le prix unitaire ne peut pas être négatif.")
            .When(x => x.UnitPrice.HasValue);

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("La description est requise lorsqu'aucun article du catalogue n'est sélectionné.")
            .When(x => !x.CatalogItemId.HasValue);

        RuleFor(x => x.UnitPrice)
            .NotNull().WithMessage("Le prix unitaire est requis lorsqu'aucun article du catalogue n'est sélectionné.")
            .When(x => !x.CatalogItemId.HasValue);

        RuleFor(x => x.Description).MaximumLength(500);
        RuleFor(x => x.Unit).MaximumLength(30);
    }
}
