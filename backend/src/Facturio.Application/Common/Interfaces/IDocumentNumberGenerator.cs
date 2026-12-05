using Facturio.Domain.Enums;

namespace Facturio.Application.Common.Interfaces;

public interface IDocumentNumberGenerator
{
    Task<string> GenerateNextAsync(
        Guid tenantId,
        DocumentType documentType,
        string prefix,
        int year,
        CancellationToken cancellationToken = default);
}
