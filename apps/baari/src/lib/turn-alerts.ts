import { useEffect, useRef } from 'react';
import { crossedThresholds } from '@baari/core';
import type { TokenStatusView } from '@baari/api';
import { useT } from './i18n';

/** Ask the browser for permission to show alerts (call from a button press). */
export async function requestBrowserAlerts(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

export function browserAlertsState(): 'granted' | 'denied' | 'default' | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/**
 * Web: while the token page is open (even in a background tab), alert when the patient crosses a
 * threshold or is called. Android gets real push from the server instead.
 */
export function useTurnAlerts(
  token: TokenStatusView | null | undefined,
  thresholds: readonly number[],
): void {
  const t = useT();
  const previous = useRef<{ ahead: number | null; status: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    const before = previous.current;
    previous.current = { ahead: token.ahead, status: token.status };
    if (!before) return;

    let message: string | null = null;
    if (token.status === 'called' && before.status !== 'called') {
      message = t('push.yourTurn.body', { token: token.token_no, clinic: token.clinic_name });
    } else if (before.ahead !== null && token.ahead !== null) {
      const crossed = crossedThresholds(before.ahead, token.ahead, thresholds);
      if (crossed.length > 0) {
        message = t('push.away.body', { token: token.token_no, ahead: token.ahead });
      }
    }
    if (!message) return;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator)
      navigator.vibrate([400, 200, 400]);
    if (browserAlertsState() === 'granted') {
      new Notification(t('push.title'), { body: message, tag: `baari-${token.token_id}` });
    }
  }, [token, thresholds, t]);
}
