import { useCallback, useMemo } from 'react';
import { can as roleCan, zonedNow, type Permission } from '@baari/core';
import type { MessageKey } from '@baari/i18n';
import { useAuth } from './auth';
import { rupees } from './money';
import { useT } from './i18n';

/** The active clinic, its organisation, the user's role there and a permission check. */
export function useHms() {
  const { activeClinic, me } = useAuth();
  const role = activeClinic?.role ?? null;
  const can = useCallback((p: Permission) => roleCan(role, p), [role]);
  const today = activeClinic ? zonedNow(activeClinic.timezone).date : '';
  return useMemo(
    () => ({
      clinic: activeClinic,
      clinicId: activeClinic?.id ?? '',
      orgId: activeClinic?.organizationId ?? '',
      role,
      can,
      today,
      myName: me?.profile.full_name ?? '',
    }),
    [activeClinic, role, can, today, me],
  );
}

/** 123450 → "₹1,234.5". */
export const inr = (paise: number | null | undefined) => `₹${rupees(paise ?? 0)}`;

export const paiseToInput = (paise: number | null | undefined) =>
  paise == null ? '' : String(paise / 100);

/** Optional whole/decimal number from a text field; undefined when empty, NaN when invalid. */
export function numberOrUndefined(text: string): number | undefined {
  const s = text.trim();
  if (!s) return undefined;
  return Number(s.replace(',', '.'));
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2027-01-06" or an ISO timestamp → "6 Jan 2027". */
export const fmtDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    : '';

/** ISO timestamp → "6 Jan, 4:05 pm". */
export const fmtDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '';

/** Days since an ISO timestamp, counting the first day as day 1. */
export const dayNumber = (iso: string) =>
  Math.max(1, Math.ceil((Date.now() - new Date(iso).getTime()) / 86_400_000));

/** "45 y · M" for a patient. */
export function useAgeSex() {
  const t = useT();
  return useCallback(
    (p: { age_years?: number | null; sex?: string | null }) =>
      [
        p.age_years != null ? t('patients.ageShort', { age: p.age_years }) : null,
        p.sex ? t(`patients.sexShort.${p.sex}` as MessageKey) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    [t],
  );
}

/** Badge colour for a lab order status. */
export const labTone = (s: string): 'success' | 'neutral' | 'warning' | 'danger' =>
  s === 'completed' ? 'success' : s === 'cancelled' ? 'neutral' : 'warning';

/** ISO timestamp → "4:05 pm" (India time). */
export const fmtTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '';

/** "2027-01-06" + "09:30" → ISO timestamp in India time, or null when either is malformed. */
export function istTimestamp(date: string, time: string): string | null {
  const t = time.trim().replace('.', ':');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim()) || !/^\d{1,2}:\d{2}$/.test(t)) return null;
  const [h, m] = t.split(':').map(Number) as [number, number];
  if (h > 23 || m > 59) return null;
  return `${date.trim()}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`;
}

/** ISO timestamp → { date: "2027-01-06", time: "09:30" } in India time. */
export function istParts(iso: string): { date: string; time: string } {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}
