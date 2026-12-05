import { describe, expect, it } from 'vitest';
import { formatMoney } from './format.utils';

describe('formatMoney', () => {
  it('formats TND with 3 decimal places', () => {
    const formatted = formatMoney(1250.5, 'TND');
    expect(formatted).toContain('TND');
    expect(formatted).toContain(',500');
  });

  it('formats EUR with 2 decimal places', () => {
    const formatted = formatMoney(1250.5, 'EUR');
    expect(formatted).toContain('EUR');
    expect(formatted).toContain(',50');
    expect(formatted).not.toContain(',500');
  });
});
