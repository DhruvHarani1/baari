/**
 * Web: no device push yet (Web Push needs a service worker; see docs/PLAN.md §6.3). While the token
 * screen is open, the browser shows in-page alerts instead (turn-alerts.ts).
 */
export function usePushSetup(_enabled: boolean): void {}

export async function unregisterPush(): Promise<void> {}
