import { describe, expect, it } from 'vitest';
import { computeDocumentTotals, computeLineAmounts } from './document-calculations.utils';

describe('document-calculations.utils', () => {
  it('computes line discount, VAT and TTC accurately for TND', () => {
    const res = computeLineAmounts(
      { quantity: 2, unitPrice: 500, discountRate: 10, vatRate: 19 },
      'TND',
    );
    expect(res.grossAmount).toBe(1000);
    expect(res.discountAmount).toBe(100);
    expect(res.netSubtotal).toBe(900);
    expect(res.vatAmount).toBe(171);
    expect(res.lineTotal).toBe(1071);
  });

  it('aggregates VAT breakdown by rate and includes stamp duty', () => {
    const totals = computeDocumentTotals(
      [
        { quantity: 1, unitPrice: 1000, discountRate: 0, vatRate: 19 },
        { quantity: 2, unitPrice: 200, discountRate: 0, vatRate: 7 },
      ],
      1,
      'TND',
    );
    expect(totals.subtotalAmount).toBe(1400);
    expect(totals.vatAmount).toBe(218);
    expect(totals.stampDutyAmount).toBe(1);
    expect(totals.totalAmount).toBe(1619);
    expect(totals.vatBreakdown.length).toBe(2);
    expect(totals.vatBreakdown[0]).toEqual({ rate: 7, baseAmount: 400, vatAmount: 28 });
    expect(totals.vatBreakdown[1]).toEqual({ rate: 19, baseAmount: 1000, vatAmount: 190 });
  });
});
