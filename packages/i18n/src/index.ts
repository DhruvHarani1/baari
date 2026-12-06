import { en, type MessageKey, type Messages } from './en';
import { hi } from './hi';

export type { MessageKey, Messages };

export const LANGUAGES = ['en', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

export const dictionaries: Record<Language, Messages> = { en, hi };

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

export type TranslateParams = Record<string, string | number>;

/** Look up a message and fill {placeholders}. Falls back to English, then to the key. */
export function translate(lang: Language, key: MessageKey, params?: TranslateParams): string {
  const template = dictionaries[lang][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
