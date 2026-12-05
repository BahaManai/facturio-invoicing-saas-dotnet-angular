using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class Payment : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public Guid InvoiceId { get; private set; }
    public decimal Amount { get; private set; }
    public DateOnly PaymentDate { get; private set; }
    public PaymentMethod Method { get; private set; }
    public string? Reference { get; private set; }
    public string? Notes { get; private set; }
    public Guid? RecordedByUserId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public Invoice Invoice { get; private set; } = null!;

    private Payment()
    {
    }

    public static Payment Create(
        Guid tenantId,
        Guid invoiceId,
        decimal amount,
        DateOnly paymentDate,
        PaymentMethod method,
        string? reference,
        string? notes,
        Guid? recordedByUserId,
        DateTimeOffset createdAt)
    {
        if (tenantId == Guid.Empty || invoiceId == Guid.Empty)
            throw new DomainException("TenantId et InvoiceId sont requis pour un paiement.");

        if (amount <= 0)
            throw new DomainException("Le montant du paiement doit être strictement positif.");

        return new Payment
        {
            TenantId = tenantId,
            InvoiceId = invoiceId,
            Amount = FinancialCalculator.RoundMoney(amount),
            PaymentDate = paymentDate,
            Method = method,
            Reference = reference?.Trim(),
            Notes = notes?.Trim(),
            RecordedByUserId = recordedByUserId,
            CreatedAt = createdAt
        };
    }
}
