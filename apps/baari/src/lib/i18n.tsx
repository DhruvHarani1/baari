import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_LANGUAGE,
  translate,
  type Language,
  type MessageKey,
  type TranslateParams,
} from '@baari/i18n';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// TODO(phase 2): persist the choice (profile.preferred_language + local storage).
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const value = useMemo(() => ({ language, setLanguage }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}

/** `const t = useT(); t('token.aheadCount', { count: 4 })` */
export function useT() {
  const { language } = useLanguage();
  return useCallback(
    (key: MessageKey, params?: TranslateParams) => translate(language, key, params),
    [language],
  );
}
