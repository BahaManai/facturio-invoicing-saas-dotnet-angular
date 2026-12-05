using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Common;

public readonly record struct LineCalculationResult(
    decimal GrossAmount,
    decimal DiscountAmount,
    decimal SubtotalAmount,
    decimal VatAmount,
    decimal TotalAmount);

public static class FinancialCalculator
{
    public const int MonetaryDecimals = 3;

    public static decimal RoundMoney(decimal value) =>
        Math.Round(value, MonetaryDecimals, MidpointRounding.AwayFromZero);

    public static LineCalculationResult CalculateLine(
        decimal quantity,
        decimal unitPrice,
        decimal discountRate,
        decimal vatRate)
    {
        if (quantity <= 0)
            throw new DomainException("La quantité d'une ligne doit être strictement positive.");

        if (unitPrice < 0)
            throw new DomainException("Le prix unitaire ne peut pas être négatif.");

        if (discountRate is < 0 or > 100)
            throw new DomainException("Le taux de remise doit être compris entre 0 et 100 %.");

        if (vatRate is < 0 or > 100)
            throw new DomainException("Le taux de TVA doit être compris entre 0 et 100 %.");

        var gross = RoundMoney(quantity * unitPrice);
        var discount = RoundMoney(gross * (discountRate / 100m));
        var subtotal = RoundMoney(gross - discount);
        var vat = RoundMoney(subtotal * (vatRate / 100m));
        var total = RoundMoney(subtotal + vat);

        return new LineCalculationResult(gross, discount, subtotal, vat, total);
    }
}
