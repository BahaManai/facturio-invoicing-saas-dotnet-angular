using Facturio.Domain.Common;
using Facturio.Domain.Enums;
using Facturio.Domain.Exceptions;

namespace Facturio.Domain.Entities;

public class DocumentSequence : BaseEntity, ITenantEntity
{
    public Guid TenantId { get; set; }
    public DocumentType DocumentType { get; private set; }
    public int Year { get; private set; }
    public int LastNumber { get; private set; }

    private DocumentSequence()
    {
    }

    public static DocumentSequence Create(Guid tenantId, DocumentType documentType, int year)
    {
        if (tenantId == Guid.Empty)
            throw new DomainException("L'identifiant du tenant est requis.");

        if (year < 2000 || year > 2100)
            throw new DomainException("L'année de séquence est invalide.");

        return new DocumentSequence
        {
            TenantId = tenantId,
            DocumentType = documentType,
            Year = year,
            LastNumber = 0
        };
    }

    public int NextNumber()
    {
        LastNumber++;
        return LastNumber;
    }
}
