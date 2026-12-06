import { describe, expect, it } from 'vitest';
import { dictionaries, LANGUAGES, translate } from './index';
import { en } from './en';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  it.each(LANGUAGES)('%s has every key with the same placeholders as English', (lang) => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const text = dictionaries[lang][key];
      expect(text, key).toBeTruthy();
      expect(placeholders(text), key).toEqual(placeholders(en[key]));
    }
  });

  it('fills placeholders', () => {
    expect(translate('en', 'token.estimate', { min: 25, max: 35 })).toBe('About 25–35 min');
    expect(translate('hi', 'token.aheadCount', { count: 4 })).toBe('आपसे पहले 4 लोग');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(translate('en', 'token.estimate', { min: 5 })).toBe('About 5–{max} min');
  });
});
