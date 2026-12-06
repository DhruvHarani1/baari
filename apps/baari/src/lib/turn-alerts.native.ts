import type { TokenStatusView } from '@baari/api';

/** Android/iOS: the server sends real push notifications (supabase/functions/notify). */
export async function requestBrowserAlerts(): Promise<boolean> {
  return false;
}

export function browserAlertsState(): 'unsupported' {
  return 'unsupported';
}

export function useTurnAlerts(_token: TokenStatusView | null | undefined, _t: readonly number[]) {}
