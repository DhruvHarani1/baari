import { describe, expect, it } from 'vitest';
import { bmi, lineTotal, parseRupees } from './money';

describe('parseRupees', () => {
  it('reads rupee amounts as paise', () => {
    expect(parseRupees('500')).toBe(50000);
    expect(parseRupees('₹ 1,234.5')).toBe(123450);
    expect(parseRupees('0.05')).toBe(5);
  });
  it('refuses anything else', () => {
    expect(parseRupees('')).toBeNull();
    expect(parseRupees('12.345')).toBeNull();
    expect(parseRupees('-5')).toBeNull();
    expect(parseRupees('abc')).toBeNull();
  });
});

describe('bmi', () => {
  it('works it out from weight and height', () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmi(null, 175)).toBeNull();
  });
});

describe('lineTotal', () => {
  it('adds GST like the database does', () => {
    expect(lineTotal(2, 20000, 18)).toEqual({ amount: 40000, tax: 7200, total: 47200 });
    expect(lineTotal(1.5, 333)).toEqual({ amount: 500, tax: 0, total: 500 });
  });
});
