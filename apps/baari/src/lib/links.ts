import { Platform } from 'react-native';

/** Public web address of the app, used in shared links and QR codes. */
export function appUrl(): string {
  const configured = process.env.EXPO_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return 'https://app.baari.in';
}

export const clinicLink = (slug: string) => `${appUrl()}/c/${slug}`;
export const trackingLink = (code: string) => `${appUrl()}/t/${code}`;

/**
 * Accepts what a patient types or scans: a clinic code ("sharma-demo") or any Baari link to a
 * clinic, tracking page or desk check-in. Returns an in-app path, or null.
 */
export function pathFromInput(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const match = value.match(/\/(c|t|checkin)\/([A-Za-z0-9-]{3,64})\/?(?:[?#].*)?$/);
  if (match) return `/${match[1]}/${match[2]}`;
  if (/^[A-Za-z0-9-]{3,64}$/.test(value)) return `/c/${value.toLowerCase()}`;
  return null;
}
