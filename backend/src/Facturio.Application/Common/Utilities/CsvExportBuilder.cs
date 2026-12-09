using System.Globalization;
using System.Text;

namespace Facturio.Application.Common.Utilities;

public sealed class CsvExportBuilder
{
    private const char Separator = ';';
    private static readonly CultureInfo FrenchCulture = CultureInfo.GetCultureInfo("fr-FR");
    private static readonly UTF8Encoding Utf8WithBom = new(encoderShouldEmitUTF8Identifier: true);

    private readonly StringBuilder _sb = new();

    public CsvExportBuilder AddHeader(params string[] headers)
    {
        AppendRow(headers, sanitizeFormulas: false);
        return this;
    }

    public CsvExportBuilder AddRow(params string?[] cells)
    {
        AppendRow(cells, sanitizeFormulas: true);
        return this;
    }

    public byte[] BuildBytes()
    {
        var preamble = Utf8WithBom.GetPreamble();
        var body = Utf8WithBom.GetBytes(_sb.ToString());
        var result = new byte[preamble.Length + body.Length];
        Buffer.BlockCopy(preamble, 0, result, 0, preamble.Length);
        Buffer.BlockCopy(body, 0, result, preamble.Length, body.Length);
        return result;
    }

    public static string FormatAmount(decimal amount, string? currency = null)
    {
        var decimals = string.Equals(currency, "TND", StringComparison.OrdinalIgnoreCase) ? 3 : 2;
        return amount.ToString($"F{decimals}", FrenchCulture);
    }

    public static string FormatDate(DateOnly date) =>
        date.ToString("dd/MM/yyyy", FrenchCulture);

    public static string EscapeCell(string? value, bool sanitizeFormula = true)
    {
        if (string.IsNullOrEmpty(value))
            return string.Empty;

        var normalized = value
            .Replace("\r\n", " ", StringComparison.Ordinal)
            .Replace('\n', ' ')
            .Replace('\r', ' ');

        // Neutralize spreadsheet formula injection (=, +, -, @, tab)
        if (sanitizeFormula && normalized.Length > 0 && IsFormulaPrefix(normalized[0]))
        {
            normalized = "'" + normalized;
        }

        if (normalized.Contains(Separator) || normalized.Contains('"'))
        {
            return $"\"{normalized.Replace("\"", "\"\"", StringComparison.Ordinal)}\"";
        }

        return normalized;
    }

    private void AppendRow(string?[] cells, bool sanitizeFormulas)
    {
        for (var i = 0; i < cells.Length; i++)
        {
            if (i > 0)
                _sb.Append(Separator);

            _sb.Append(EscapeCell(cells[i], sanitizeFormulas));
        }

        _sb.Append("\r\n");
    }

    private static bool IsFormulaPrefix(char c) =>
        c is '=' or '+' or '-' or '@' or '\t';
}
