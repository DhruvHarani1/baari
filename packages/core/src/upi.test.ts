import { describe, expect, it } from 'vitest';
import { normalizeUpiReference, upiPayUrl } from './upi';

describe('upiPayUrl', () => {
  it('builds a pay link with the amount in rupees', () => {
    expect(
      upiPayUrl({
        vpa: 'founder@okicici',
        payee: 'Baari Health',
        amountPaise: 999900,
        note: 'Baari Clinic',
      }),
    ).toBe('upi://pay?pa=founder@okicici&pn=Baari%20Health&am=9999.00&cu=INR&tn=Baari%20Clinic');
  });
  it('keeps the note short', () => {
    const url = upiPayUrl({ vpa: 'a@b', payee: 'x', amountPaise: 100, note: 'n'.repeat(80) });
    expect(url.endsWith(`tn=${'n'.repeat(50)}`)).toBe(true);
  });
});

describe('normalizeUpiReference', () => {
  it('accepts a UTR typed with spaces or dashes', () => {
    expect(normalizeUpiReference(' 4321 5678-9012 ')).toBe('432156789012');
    expect(normalizeUpiReference('t2026abc')).toBe('T2026ABC');
  });
  it('rejects short or odd values', () => {
    expect(normalizeUpiReference('123')).toBeNull();
    expect(normalizeUpiReference('12345#789')).toBeNull();
  });
});
