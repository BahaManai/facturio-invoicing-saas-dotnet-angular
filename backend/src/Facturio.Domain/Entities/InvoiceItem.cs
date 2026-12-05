using Facturio.Domain.Common;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class InvoiceItem : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid InvoiceId { get; private set; }
    public Guid? CatalogItemId { get; private set; }
    public int LineOrder { get; private set; }
    public string Description { get; private set; } = string.Empty;
    public string Unit { get; private set; } = "Unité";
    public decimal Quantity { get; private set; }
    public decimal UnitPrice { get; private set; }
    public decimal DiscountRate { get; private set; }
    public decimal VatRate { get; private set; }
    public decimal LineDiscountAmount { get; private set; }
    public decimal LineSubtotal { get; private set; }
    public decimal LineVatAmount { get; private set; }
    public decimal LineTotal { get; private set; }

    public Invoice Invoice { get; private set; } = null!;
    public CatalogItem? CatalogItem { get; private set; }

    private InvoiceItem()
    {
    }

    public static InvoiceItem Create(
        Guid tenantId,
        Guid invoiceId,
        int lineOrder,
        string description,
        decimal quantity,
        decimal unitPrice,
        decimal vatRate,
        decimal discountRate = 0m,
        string unit = "Unité",
        Guid? catalogItemId = null)
    {
        if (tenantId == Guid.Empty || invoiceId == Guid.Empty)
            throw new DomainException("TenantId et InvoiceId sont requis pour une ligne de facture.");

        if (string.IsNullOrWhiteSpace(description))
            throw new DomainException("La description de la ligne de facture est requise.");

        var calc = FinancialCalculator.CalculateLine(quantity, unitPrice, discountRate, vatRate);

        return new InvoiceItem
        {
            TenantId = tenantId,
            InvoiceId = invoiceId,
            CatalogItemId = catalogItemId,
            LineOrder = lineOrder,
            Description = description.Trim(),
            Unit = string.IsNullOrWhiteSpace(unit) ? "Unité" : unit.Trim(),
            Quantity = quantity,
            UnitPrice = FinancialCalculator.RoundMoney(unitPrice),
            DiscountRate = discountRate,
            VatRate = vatRate,
            LineDiscountAmount = calc.DiscountAmount,
            LineSubtotal = calc.SubtotalAmount,
            LineVatAmount = calc.VatAmount,
            LineTotal = calc.TotalAmount
        };
    }
}
