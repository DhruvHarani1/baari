import { describe, expect, it } from 'vitest';
import { maskEmail, normalizeEmail } from './email';

describe('normalizeEmail', () => {
  it('trims and lower-cases', () => {
    expect(normalizeEmail('  Dr.Mehta@Clinic.IN ')).toBe('dr.mehta@clinic.in');
  });
  it('rejects things that are not emails', () => {
    expect(normalizeEmail('')).toBeNull();
    expect(normalizeEmail('dhruv')).toBeNull();
    expect(normalizeEmail('dhruv@gmail')).toBeNull();
    expect(normalizeEmail('a b@gmail.com')).toBeNull();
    expect(normalizeEmail(`${'x'.repeat(250)}@g.com`)).toBeNull();
  });
});

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('dhruv@gmail.com')).toBe('d•••@gmail.com');
  });
  it('never shows a malformed value', () => {
    expect(maskEmail('nope')).toBe('•••');
  });
});
