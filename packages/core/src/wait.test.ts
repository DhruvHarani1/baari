import { describe, expect, it } from 'vitest';
import { estimateWait, updateAverageConsult } from './wait';

describe('estimateWait', () => {
  it('is zero when nobody is ahead', () => {
    expect(estimateWait(0, 7)).toEqual({ min: 0, max: 0 });
  });

  it('gives a 5-minute-rounded range around the expected wait', () => {
    const { min, max } = estimateWait(4, 7); // expected 28 min
    expect(min % 5).toBe(0);
    expect(max % 5).toBe(0);
    expect(min).toBeLessThanOrEqual(28);
    expect(max).toBeGreaterThanOrEqual(28);
    expect(max).toBeGreaterThan(min);
  });

  it('never returns a negative lower bound', () => {
    expect(estimateWait(1, 2).min).toBeGreaterThanOrEqual(0);
  });
});

describe('updateAverageConsult', () => {
  it('moves the average toward the observed consult', () => {
    expect(updateAverageConsult(10, 5)).toBe(9);
  });

  it('caps outliers so one long gap does not wreck the estimate', () => {
    expect(updateAverageConsult(5, 300)).toBe(8); // capped at 4×avg = 20 → 0.2*20 + 0.8*5
  });

  it('ignores invalid observations', () => {
    expect(updateAverageConsult(7, 0)).toBe(7);
    expect(updateAverageConsult(7, Number.NaN)).toBe(7);
  });
});
