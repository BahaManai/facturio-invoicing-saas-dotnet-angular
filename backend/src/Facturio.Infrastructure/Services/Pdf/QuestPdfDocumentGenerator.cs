using System.Globalization;
using Facturio.Application.Common.Interfaces;
using Facturio.Domain.Entities;
using Facturio.Domain.Enums;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Facturio.Infrastructure.Services.Pdf;

public sealed class QuestPdfDocumentGenerator(ITenantLogoStorage? logoStorage = null) : IPdfDocumentGenerator
{
    private static readonly CultureInfo FrenchCulture = CultureInfo.GetCultureInfo("fr-FR");

    private const string PrimaryColor = "#1E293B";
    private const string AccentColor = "#4F46E5";
    private const string MutedColor = "#64748B";
    private const string BorderColor = "#E2E8F0";
    private const string SurfaceColor = "#F8FAFC";

    static QuestPdfDocumentGenerator()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public byte[] GenerateQuotePdf(Quote quote, Tenant tenant)
    {
        var lines = quote.Items
            .OrderBy(i => i.LineOrder)
            .Select(i => new PrintableLine(
                i.LineOrder,
                i.Description,
                i.Unit,
                i.Quantity,
                i.UnitPrice,
                i.DiscountRate,
                i.VatRate,
                i.LineSubtotal,
                i.LineVatAmount))
            .ToList();

        var model = new PrintableDocument(
            DocumentTitle: "DEVIS",
            DocumentNumber: quote.QuoteNumber,
            StatusLabel: FormatQuoteStatus(quote.Status),
            StatusHexColor: GetQuoteStatusColor(quote.Status),
            IssueDate: quote.IssueDate,
            SecondaryDateLabel: "Valable jusqu'au",
            SecondaryDate: quote.ValidUntil,
            Currency: quote.Currency,
            SubtotalAmount: quote.SubtotalAmount,
            DiscountAmount: quote.DiscountAmount,
            VatAmount: quote.VatAmount,
            StampDutyAmount: 0m,
            TotalAmount: quote.TotalAmount,
            ShowPaymentsSummary: false,
            AmountPaid: 0m,
            RemainingAmount: 0m,
            Notes: quote.Notes,
            Terms: quote.TermsAndConditions,
            Tenant: tenant,
            TenantLogo: LoadTenantLogo(tenant),
            Client: quote.Client,
            Lines: lines);

        return BuildPdf(model);
    }

    public byte[] GenerateInvoicePdf(Invoice invoice, Tenant tenant)
    {
        var lines = invoice.Items
            .OrderBy(i => i.LineOrder)
            .Select(i => new PrintableLine(
                i.LineOrder,
                i.Description,
                i.Unit,
                i.Quantity,
                i.UnitPrice,
                i.DiscountRate,
                i.VatRate,
                i.LineSubtotal,
                i.LineVatAmount))
            .ToList();

        var model = new PrintableDocument(
            DocumentTitle: "FACTURE",
            DocumentNumber: invoice.InvoiceNumber,
            StatusLabel: FormatInvoiceStatus(invoice.Status),
            StatusHexColor: GetInvoiceStatusColor(invoice.Status),
            IssueDate: invoice.IssueDate,
            SecondaryDateLabel: "Date d'échéance",
            SecondaryDate: invoice.DueDate,
            Currency: invoice.Currency,
            SubtotalAmount: invoice.SubtotalAmount,
            DiscountAmount: invoice.DiscountAmount,
            VatAmount: invoice.VatAmount,
            StampDutyAmount: invoice.StampDutyAmount,
            TotalAmount: invoice.TotalAmount,
            ShowPaymentsSummary: invoice.Status != InvoiceStatus.Draft,
            AmountPaid: invoice.AmountPaid,
            RemainingAmount: invoice.RemainingAmount,
            Notes: invoice.Notes,
            Terms: null,
            Tenant: tenant,
            TenantLogo: LoadTenantLogo(tenant),
            Client: invoice.Client,
            Lines: lines);

        return BuildPdf(model);
    }

    private Image? LoadTenantLogo(Tenant tenant)
    {
        if (logoStorage is null || string.IsNullOrWhiteSpace(tenant.LogoStorageKey))
            return null;

        var bytes = logoStorage.TryReadBytes(tenant.LogoStorageKey);
        if (bytes is null || bytes.Length == 0)
            return null;

        try
        {
            return Image.FromBinaryData(bytes);
        }
        catch
        {
            return null;
        }
    }

    private static byte[] BuildPdf(PrintableDocument doc)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(1.5f, Unit.Centimetre);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor(PrimaryColor));

                page.Header().Element(c => ComposeHeader(c, doc));
                page.Content().PaddingVertical(16).Element(c => ComposeContent(c, doc));
                page.Footer().Element(c => ComposeFooter(c, doc));
            });
        });

        return document.GeneratePdf();
    }

    private static void ComposeHeader(IContainer container, PrintableDocument doc)
    {
        container.Column(col =>
        {
            col.Item().Row(row =>
            {
                row.RelativeItem().Column(left =>
                {
                    if (doc.TenantLogo is not null)
                    {
                        left.Item()
                            .PaddingBottom(6)
                            .MaxHeight(38)
                            .MaxWidth(150)
                            .Image(doc.TenantLogo)
                            .FitArea();
                    }

                    left.Item().Text(doc.Tenant.LegalName ?? doc.Tenant.Name)
                        .FontSize(16).SemiBold().FontColor(AccentColor);

                    if (!string.IsNullOrWhiteSpace(doc.Tenant.TaxId))
                        left.Item().Text($"Matricule fiscal : {doc.Tenant.TaxId}").FontSize(8.5f).FontColor(MutedColor);

                    var addressLine = JoinNonEmpty(", ", doc.Tenant.Address, doc.Tenant.City, doc.Tenant.Country);
                    if (!string.IsNullOrWhiteSpace(addressLine))
                        left.Item().Text(addressLine).FontSize(8.5f).FontColor(MutedColor);

                    var contactLine = JoinNonEmpty(" · ", doc.Tenant.Email, doc.Tenant.Phone);
                    if (!string.IsNullOrWhiteSpace(contactLine))
                        left.Item().Text(contactLine).FontSize(8.5f).FontColor(MutedColor);
                });

                row.ConstantItem(200).AlignRight().Column(right =>
                {
                    right.Item().AlignRight().Text(doc.DocumentTitle)
                        .FontSize(20).Bold().FontColor(PrimaryColor);

                    right.Item().AlignRight().Text(doc.DocumentNumber)
                        .FontSize(11).SemiBold().FontColor(AccentColor);

                    right.Item().PaddingTop(4).AlignRight()
                        .Background(doc.StatusHexColor)
                        .PaddingVertical(2).PaddingHorizontal(8)
                        .Text(doc.StatusLabel).FontSize(8).SemiBold().FontColor(Colors.White);

                    right.Item().PaddingTop(6).AlignRight()
                        .Text($"Émis le : {doc.IssueDate.ToString("dd/MM/yyyy", FrenchCulture)}")
                        .FontSize(8.5f).FontColor(MutedColor);

                    right.Item().AlignRight()
                        .Text($"{doc.SecondaryDateLabel} : {doc.SecondaryDate.ToString("dd/MM/yyyy", FrenchCulture)}")
                        .FontSize(8.5f).FontColor(MutedColor);
                });
            });

            col.Item().PaddingTop(12).LineHorizontal(1).LineColor(BorderColor);
        });
    }

    private static void ComposeContent(IContainer container, PrintableDocument doc)
    {
        container.Column(col =>
        {
            col.Spacing(16);

            // Bloc Client
            col.Item().Background(SurfaceColor).Border(1).BorderColor(BorderColor).Padding(12).Column(clientCol =>
            {
                clientCol.Item().Text("DESTINATAIRE / CLIENT").FontSize(8).SemiBold().FontColor(MutedColor);
                clientCol.Item().PaddingTop(3).Text(doc.Client.CompanyName).FontSize(11).SemiBold();

                if (!string.IsNullOrWhiteSpace(doc.Client.ContactName))
                    clientCol.Item().Text($"À l'attention de : {doc.Client.ContactName}").FontSize(8.5f);

                if (!string.IsNullOrWhiteSpace(doc.Client.TaxNumber))
                    clientCol.Item().Text($"Matricule fiscal : {doc.Client.TaxNumber}").FontSize(8.5f).FontColor(MutedColor);

                var addressLine = JoinNonEmpty(", ", doc.Client.Address, doc.Client.City, doc.Client.Country);
                if (!string.IsNullOrWhiteSpace(addressLine))
                    clientCol.Item().Text(addressLine).FontSize(8.5f).FontColor(MutedColor);

                var contactLine = JoinNonEmpty(" · ", doc.Client.Email, doc.Client.Phone);
                if (!string.IsNullOrWhiteSpace(contactLine))
                    clientCol.Item().Text(contactLine).FontSize(8.5f).FontColor(MutedColor);
            });

            // Tableau des lignes
            col.Item().Element(c => ComposeLinesTable(c, doc));

            // Notes + Totaux
            col.Item().Row(row =>
            {
                row.RelativeItem().PaddingRight(16).Column(left =>
                {
                    left.Spacing(8);

                    if (!string.IsNullOrWhiteSpace(doc.Notes))
                    {
                        left.Item().Text("Notes").FontSize(9).SemiBold();
                        left.Item().Text(doc.Notes).FontSize(8.5f).FontColor(MutedColor);
                    }

                    if (!string.IsNullOrWhiteSpace(doc.Terms))
                    {
                        left.Item().Text("Conditions").FontSize(9).SemiBold();
                        left.Item().Text(doc.Terms).FontSize(8.5f).FontColor(MutedColor);
                    }

                    if (!string.IsNullOrWhiteSpace(doc.Tenant.BankDetails))
                    {
                        left.Item().Background(SurfaceColor).Border(1).BorderColor(BorderColor).Padding(8).Column(bank =>
                        {
                            bank.Item().Text("Coordonnées bancaires").FontSize(8.5f).SemiBold();
                            bank.Item().PaddingTop(2).Text(doc.Tenant.BankDetails).FontSize(8).FontColor(MutedColor);
                        });
                    }
                });

                row.ConstantItem(225).Element(c => ComposeTotalsBox(c, doc));
            });
        });
    }

    private static void ComposeLinesTable(IContainer container, PrintableDocument doc)
    {
        container.Table(table =>
        {
            table.ColumnsDefinition(columns =>
            {
                columns.ConstantColumn(24);
                columns.RelativeColumn(4);
                columns.ConstantColumn(48);
                columns.ConstantColumn(68);
                columns.ConstantColumn(44);
                columns.ConstantColumn(42);
                columns.ConstantColumn(76);
            });

            table.Header(header =>
            {
                static IContainer HeaderCell(IContainer c) =>
                    c.Background(PrimaryColor).PaddingVertical(6).PaddingHorizontal(5);

                header.Cell().Element(HeaderCell).Text("#").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).Text("Description").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).AlignRight().Text("Qté").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).AlignRight().Text("PU HT").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).AlignRight().Text("Rem.").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).AlignRight().Text("TVA").FontSize(8.5f).SemiBold().FontColor(Colors.White);
                header.Cell().Element(HeaderCell).AlignRight().Text("Total HT").FontSize(8.5f).SemiBold().FontColor(Colors.White);
            });

            var rowIndex = 0;
            foreach (var line in doc.Lines)
            {
                var bg = rowIndex % 2 == 1 ? SurfaceColor : Colors.White.ToString();
                rowIndex++;

                IContainer DataCell(IContainer c) =>
                    c.Background(bg).BorderBottom(0.5f).BorderColor(BorderColor).PaddingVertical(6).PaddingHorizontal(5);

                table.Cell().Element(DataCell).Text(line.LineOrder.ToString(CultureInfo.InvariantCulture)).FontSize(8.5f).FontColor(MutedColor);
                table.Cell().Element(DataCell).Column(desc =>
                {
                    desc.Item().Text(line.Description).FontSize(9);
                    if (!string.IsNullOrWhiteSpace(line.Unit))
                        desc.Item().Text(line.Unit).FontSize(7.5f).FontColor(MutedColor);
                });
                table.Cell().Element(DataCell).AlignRight().Text(line.Quantity.ToString("0.###", FrenchCulture)).FontSize(8.5f);
                table.Cell().Element(DataCell).AlignRight().Text(FormatMoney(line.UnitPrice, doc.Currency)).FontSize(8.5f);
                table.Cell().Element(DataCell).AlignRight().Text(line.DiscountRate > 0 ? $"{line.DiscountRate:0.##}%" : "—").FontSize(8.5f);
                table.Cell().Element(DataCell).AlignRight().Text($"{line.VatRate:0.##}%").FontSize(8.5f);
                table.Cell().Element(DataCell).AlignRight().Text(FormatMoney(line.LineSubtotal, doc.Currency)).FontSize(8.5f).SemiBold();
            }
        });
    }

    private static void ComposeTotalsBox(IContainer container, PrintableDocument doc)
    {
        var vatGroups = doc.Lines
            .GroupBy(l => l.VatRate)
            .OrderBy(g => g.Key)
            .Select(g => (Rate: g.Key, Amount: g.Sum(x => x.LineVatAmount)))
            .Where(x => x.Amount > 0m)
            .ToList();

        container.Border(1).BorderColor(BorderColor).Padding(10).Column(col =>
        {
            col.Spacing(5);

            AddTotalRow(col, "Total HT", FormatMoney(doc.SubtotalAmount, doc.Currency));

            if (doc.DiscountAmount > 0m)
                AddTotalRow(col, "Total remises", $"- {FormatMoney(doc.DiscountAmount, doc.Currency)}", MutedColor);

            if (vatGroups.Count > 0)
            {
                foreach (var vat in vatGroups)
                    AddTotalRow(col, $"TVA ({vat.Rate:0.##}%)", FormatMoney(vat.Amount, doc.Currency));
            }
            else
            {
                AddTotalRow(col, "TVA", FormatMoney(doc.VatAmount, doc.Currency));
            }

            if (doc.StampDutyAmount > 0m)
                AddTotalRow(col, "Timbre fiscal", FormatMoney(doc.StampDutyAmount, doc.Currency));

            col.Item().PaddingVertical(3).LineHorizontal(1).LineColor(PrimaryColor);

            col.Item().Row(row =>
            {
                row.RelativeItem().Text("Total TTC").FontSize(11).Bold();
                row.ConstantItem(115).AlignRight().Text($"{FormatMoney(doc.TotalAmount, doc.Currency)} {doc.Currency}")
                    .FontSize(11).Bold().FontColor(AccentColor);
            });

            if (doc.ShowPaymentsSummary)
            {
                col.Item().PaddingTop(4).LineHorizontal(0.5f).LineColor(BorderColor);
                AddTotalRow(col, "Montant payé", FormatMoney(doc.AmountPaid, doc.Currency), "#059669");
                col.Item().Row(row =>
                {
                    row.RelativeItem().Text("Reste à payer").FontSize(9.5f).SemiBold();
                    row.ConstantItem(115).AlignRight()
                        .Text($"{FormatMoney(doc.RemainingAmount, doc.Currency)} {doc.Currency}")
                        .FontSize(9.5f).SemiBold()
                        .FontColor(doc.RemainingAmount > 0 ? "#DC2626" : "#059669");
                });
            }
        });
    }

    private static void AddTotalRow(ColumnDescriptor col, string label, string value, string? color = null)
    {
        col.Item().Row(row =>
        {
            row.RelativeItem().Text(label).FontSize(8.5f).FontColor(color ?? MutedColor);
            row.ConstantItem(110).AlignRight().Text(value).FontSize(8.5f).FontColor(color ?? PrimaryColor);
        });
    }

    private static void ComposeFooter(IContainer container, PrintableDocument doc)
    {
        container.Column(col =>
        {
            col.Item().LineHorizontal(0.5f).LineColor(BorderColor);
            col.Item().PaddingTop(6).Row(row =>
            {
                row.RelativeItem().Text(
                    string.IsNullOrWhiteSpace(doc.Tenant.LegalFooterNote)
                        ? $"{doc.Tenant.Name} — Document généré par Facturio"
                        : doc.Tenant.LegalFooterNote)
                    .FontSize(7.5f).FontColor(MutedColor);

                row.ConstantItem(80).AlignRight().Text(text =>
                {
                    text.DefaultTextStyle(s => s.FontSize(7.5f).FontColor(MutedColor));
                    text.Span("Page ");
                    text.CurrentPageNumber();
                    text.Span(" / ");
                    text.TotalPages();
                });
            });
        });
    }

    private static string FormatMoney(decimal amount, string currency)
    {
        var decimals = string.Equals(currency, "TND", StringComparison.OrdinalIgnoreCase) ? 3 : 2;
        return amount.ToString($"N{decimals}", FrenchCulture);
    }

    private static string JoinNonEmpty(string separator, params string?[] parts) =>
        string.Join(separator, parts.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => p!.Trim()));

    private static string FormatQuoteStatus(QuoteStatus status) => status switch
    {
        QuoteStatus.Draft => "BROUILLON",
        QuoteStatus.Sent => "ENVOYÉ",
        QuoteStatus.Accepted => "ACCEPTÉ",
        QuoteStatus.Rejected => "REFUSÉ",
        QuoteStatus.Expired => "EXPIRÉ",
        QuoteStatus.Converted => "CONVERTI",
        _ => status.ToString().ToUpperInvariant()
    };

    private static string GetQuoteStatusColor(QuoteStatus status) => status switch
    {
        QuoteStatus.Accepted or QuoteStatus.Converted => "#059669",
        QuoteStatus.Sent => "#4F46E5",
        QuoteStatus.Rejected or QuoteStatus.Expired => "#DC2626",
        _ => "#64748B"
    };

    private static string FormatInvoiceStatus(InvoiceStatus status) => status switch
    {
        InvoiceStatus.Draft => "BROUILLON",
        InvoiceStatus.Issued => "ÉMISE",
        InvoiceStatus.PartiallyPaid => "PAIEMENT PARTIEL",
        InvoiceStatus.Paid => "PAYÉE",
        InvoiceStatus.Overdue => "EN RETARD",
        InvoiceStatus.Cancelled => "ANNULÉE",
        _ => status.ToString().ToUpperInvariant()
    };

    private static string GetInvoiceStatusColor(InvoiceStatus status) => status switch
    {
        InvoiceStatus.Paid => "#059669",
        InvoiceStatus.Issued => "#4F46E5",
        InvoiceStatus.PartiallyPaid => "#D97706",
        InvoiceStatus.Overdue or InvoiceStatus.Cancelled => "#DC2626",
        _ => "#64748B"
    };

    private sealed record PrintableLine(
        int LineOrder,
        string Description,
        string Unit,
        decimal Quantity,
        decimal UnitPrice,
        decimal DiscountRate,
        decimal VatRate,
        decimal LineSubtotal,
        decimal LineVatAmount);

    private sealed record PrintableDocument(
        string DocumentTitle,
        string DocumentNumber,
        string StatusLabel,
        string StatusHexColor,
        DateOnly IssueDate,
        string SecondaryDateLabel,
        DateOnly SecondaryDate,
        string Currency,
        decimal SubtotalAmount,
        decimal DiscountAmount,
        decimal VatAmount,
        decimal StampDutyAmount,
        decimal TotalAmount,
        bool ShowPaymentsSummary,
        decimal AmountPaid,
        decimal RemainingAmount,
        string? Notes,
        string? Terms,
        Tenant Tenant,
        Image? TenantLogo,
        Client Client,
        IReadOnlyList<PrintableLine> Lines);
}
