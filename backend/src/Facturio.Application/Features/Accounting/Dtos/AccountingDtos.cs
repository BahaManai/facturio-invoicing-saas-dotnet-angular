namespace Facturio.Application.Features.Accounting.Dtos;

public sealed record VatRateBreakdownDto(
    decimal VatRate,
    decimal TaxableBaseHt,
    decimal VatAmount,
    decimal TotalTtc,
    int LineCount);

public sealed record VatSummaryDto(
    DateOnly FromDate,
    DateOnly ToDate,
    string Currency,
    int InvoicesCount,
    decimal TotalHt,
    decimal TotalDiscount,
    decimal TotalVat,
    decimal TotalStampDuty,
    decimal TotalTtc,
    decimal TotalCollectedInPeriod,
    IReadOnlyList<VatRateBreakdownDto> ByVatRate);
