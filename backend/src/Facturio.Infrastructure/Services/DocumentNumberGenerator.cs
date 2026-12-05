using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using Facturio.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Facturio.Infrastructure.Services;

public sealed class DocumentNumberGenerator(FacturioDbContext dbContext) : IDocumentNumberGenerator
{
    public async Task<string> GenerateNextAsync(
        Guid tenantId,
        DocumentType documentType,
        string prefix,
        int year,
        CancellationToken cancellationToken = default)
    {
        var normalizedPrefix = string.IsNullOrWhiteSpace(prefix)
            ? (documentType == DocumentType.Quote ? "DEV" : "FAC")
            : prefix.Trim().ToUpperInvariant();

        int nextNumber;

        if (dbContext.Database.IsNpgsql())
        {
            var newId = Guid.NewGuid();
            var docTypeStr = documentType.ToString();

            var results = await dbContext.Database
                .SqlQueryRaw<int>(
                    """
                    INSERT INTO document_sequences ("Id", "TenantId", "DocumentType", "Year", "LastNumber")
                    VALUES ({0}, {1}, {2}, {3}, 1)
                    ON CONFLICT ("TenantId", "DocumentType", "Year")
                    DO UPDATE SET "LastNumber" = document_sequences."LastNumber" + 1
                    RETURNING "LastNumber" AS "Value";
                    """,
                    newId,
                    tenantId,
                    docTypeStr,
                    year)
                .ToListAsync(cancellationToken);

            nextNumber = results.Single();
        }
        else
        {
            var sequence = await dbContext.DocumentSequences
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(
                    s => s.TenantId == tenantId && s.DocumentType == documentType && s.Year == year,
                    cancellationToken);

            if (sequence is null)
            {
                sequence = DocumentSequence.Create(tenantId, documentType, year);
                dbContext.DocumentSequences.Add(sequence);
            }

            nextNumber = sequence.NextNumber();
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return $"{normalizedPrefix}-{year}-{nextNumber:D4}";
    }
}
