using Facturio.Domain.Entities;

namespace Facturio.Application.Common.Interfaces;

public interface IPdfDocumentGenerator
{
    byte[] GenerateQuotePdf(Quote quote, Tenant tenant);
    byte[] GenerateInvoicePdf(Invoice invoice, Tenant tenant);
}
