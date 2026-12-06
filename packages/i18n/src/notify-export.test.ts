import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dictionaries, LANGUAGES } from './index';

/**
 * The notification worker (supabase/functions, Deno) cannot import this package, so the texts it
 * needs are copied into a generated file. This test fails if the copy is stale;
 * run `pnpm gen:notify-messages` to refresh it.
 */
const TARGET = resolve(__dirname, '../../../supabase/functions/_shared/messages.ts');

function render(): string {
  const pick = (lang: (typeof LANGUAGES)[number]) =>
    Object.fromEntries(
      Object.entries(dictionaries[lang]).filter(
        ([k]) => k.startsWith('push.') || k.startsWith('sms.'),
      ),
    );
  const data = Object.fromEntries(LANGUAGES.map((l) => [l, pick(l)]));
  return (
    '// GENERATED from packages/i18n by `pnpm gen:notify-messages`. Do not edit by hand.\n' +
    `export const MESSAGES = ${JSON.stringify(data, null, 2)} as const;\n`
  );
}

describe('notification worker messages', () => {
  it('match the i18n dictionaries', () => {
    const expected = render();
    if (process.env.UPDATE_NOTIFY_MESSAGES) writeFileSync(TARGET, expected);
    expect(readFileSync(TARGET, 'utf8')).toBe(expected);
  });
});
