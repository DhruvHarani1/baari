import { useCallback } from 'react';
import { toBaariError } from '@baari/api';
import type { MessageKey } from '@baari/i18n';
import { useT } from './i18n';

/** Turn any error into a translated, user-friendly sentence. */
export function useErrorText() {
  const t = useT();
  return useCallback((error: unknown) => t(`error.${toBaariError(error).code}` as MessageKey), [t]);
}
