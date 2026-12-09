namespace Facturio.Application.Common.Models;

public sealed record CsvFileResult(
    byte[] Content,
    string FileName,
    string ContentType = "text/csv; charset=utf-8");
