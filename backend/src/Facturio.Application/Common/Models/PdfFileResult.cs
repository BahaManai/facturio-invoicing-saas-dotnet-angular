namespace Facturio.Application.Common.Models;

public sealed record PdfFileResult(
    byte[] Content,
    string FileName,
    string ContentType = "application/pdf");
