import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dictionaries } from '@baari/i18n';
import { BaariError, BACKEND_ERROR_CODES, BILLING_ERROR_CODES, toBaariError } from './errors';

const migrationsDir = join(__dirname, '../../../supabase/migrations');
const codesInMigrations = new Set(
  readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .flatMap((f) => [
      ...readFileSync(join(migrationsDir, f), 'utf8').matchAll(/private\.fail\('(\w+)'\)/g),
    ])
    .map((m) => m[1]),
);

describe('backend error codes', () => {
  it('match the codes raised in the database migrations', () => {
    expect([...codesInMigrations].sort()).toEqual([...BACKEND_ERROR_CODES].sort());
  });

  it('all have a user-facing message', () => {
    for (const code of [...BACKEND_ERROR_CODES, ...BILLING_ERROR_CODES, 'network', 'unknown']) {
      expect(dictionaries.en, code).toHaveProperty(`error.${code}`);
    }
  });
});

describe('toBaariError', () => {
  it('maps a database error to its code', () => {
    expect(toBaariError({ code: 'P0001', message: 'queue_full' }).code).toBe('queue_full');
  });

  it('maps permission errors and network failures', () => {
    expect(toBaariError({ code: '42501', message: 'permission denied' }).code).toBe('not_allowed');
    expect(toBaariError(new TypeError('Failed to fetch')).code).toBe('network');
  });

  it('falls back to unknown and keeps BaariErrors as they are', () => {
    expect(toBaariError({ code: 'XX000', message: 'boom' }).code).toBe('unknown');
    const e = new BaariError('version_conflict');
    expect(toBaariError(e)).toBe(e);
  });
});
