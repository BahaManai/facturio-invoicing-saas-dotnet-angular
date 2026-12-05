export interface EditableDocumentLine {
  catalogItemId: string | null;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
}

export interface ComputedLineAmounts {
  grossAmount: number;
  discountAmount: number;
  netSubtotal: number;
  vatAmount: number;
  lineTotal: number;
}

export interface VatBreakdownEntry {
  rate: number;
  baseAmount: number;
  vatAmount: number;
}

export interface ComputedDocumentTotals {
  subtotalAmount: number;
  discountAmount: number;
  vatAmount: number;
  stampDutyAmount: number;
  totalAmount: number;
  vatBreakdown: VatBreakdownEntry[];
}

function roundMoney(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function computeLineAmounts(
  line: Pick<EditableDocumentLine, 'quantity' | 'unitPrice' | 'discountRate' | 'vatRate'>,
  currency = 'TND',
): ComputedLineAmounts {
  const decimals = currency.toUpperCase() === 'TND' ? 3 : 2;
  const qty = Math.max(0, Number(line.quantity) || 0);
  const price = Math.max(0, Number(line.unitPrice) || 0);
  const discountRate = Math.min(100, Math.max(0, Number(line.discountRate) || 0));
  const vatRate = Math.min(100, Math.max(0, Number(line.vatRate) || 0));

  const grossAmount = roundMoney(qty * price, decimals);
  const discountAmount = roundMoney((grossAmount * discountRate) / 100, decimals);
  const netSubtotal = roundMoney(grossAmount - discountAmount, decimals);
  const vatAmount = roundMoney((netSubtotal * vatRate) / 100, decimals);
  const lineTotal = roundMoney(netSubtotal + vatAmount, decimals);

  return {
    grossAmount,
    discountAmount,
    netSubtotal,
    vatAmount,
    lineTotal,
  };
}

export function computeDocumentTotals(
  lines: ReadonlyArray<
    Pick<EditableDocumentLine, 'quantity' | 'unitPrice' | 'discountRate' | 'vatRate'>
  >,
  stampDutyAmount = 0,
  currency = 'TND',
): ComputedDocumentTotals {
  const decimals = currency.toUpperCase() === 'TND' ? 3 : 2;
  let subtotalAmount = 0;
  let discountAmount = 0;
  let vatAmount = 0;
  const vatMap = new Map<number, { baseAmount: number; vatAmount: number }>();

  for (const line of lines) {
    const computed = computeLineAmounts(line, currency);
    subtotalAmount += computed.netSubtotal;
    discountAmount += computed.discountAmount;
    vatAmount += computed.vatAmount;

    const rate = Math.min(100, Math.max(0, Number(line.vatRate) || 0));
    const current = vatMap.get(rate) ?? { baseAmount: 0, vatAmount: 0 };
    current.baseAmount = roundMoney(current.baseAmount + computed.netSubtotal, decimals);
    current.vatAmount = roundMoney(current.vatAmount + computed.vatAmount, decimals);
    vatMap.set(rate, current);
  }

  subtotalAmount = roundMoney(subtotalAmount, decimals);
  discountAmount = roundMoney(discountAmount, decimals);
  vatAmount = roundMoney(vatAmount, decimals);
  const stamp = roundMoney(Math.max(0, Number(stampDutyAmount) || 0), decimals);
  const totalAmount = roundMoney(subtotalAmount + vatAmount + stamp, decimals);

  const vatBreakdown = Array.from(vatMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rate, entry]) => ({
      rate,
      baseAmount: entry.baseAmount,
      vatAmount: entry.vatAmount,
    }));

  return {
    subtotalAmount,
    discountAmount,
    vatAmount,
    stampDutyAmount: stamp,
    totalAmount,
    vatBreakdown,
  };
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIsoDate(baseIsoDate: string, days: number): string {
  const date = new Date(`${baseIsoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
