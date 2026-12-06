/** Clinic-local time helpers. Sessions are stored as local wall-clock times ("09:00") per clinic timezone. */

export interface ZonedNow {
  /** YYYY-MM-DD in the clinic's timezone. */
  date: string;
  /** 0 = Sunday … 6 = Saturday (same as Postgres `extract(dow …)`). */
  weekday: number;
  /** Minutes since local midnight. */
  minutes: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function zonedNow(timeZone: string, now: Date = new Date()): ZonedNow {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ''),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function isValidTime(value: string): boolean {
  return TIME.test(value.trim());
}

/** "09:30" or "09:30:00" → 570. Returns NaN for invalid input. */
export function timeToMinutes(value: string): number {
  const m = TIME.exec(value.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number.NaN;
}

/** "17:00:00" → "5:00 PM" (12-hour, as most Indian clinics write timings). */
export function formatTime12(value: string): string {
  const minutes = timeToMinutes(value);
  if (Number.isNaN(minutes)) return value;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface SessionTimes {
  start_time: string;
  end_time: string;
}

/** Pick the session to show by default: the one running now, else the next one today, else the first. */
export function pickCurrentSession<T extends SessionTimes>(
  sessions: readonly T[],
  nowMinutes: number,
): T | null {
  if (sessions.length === 0) return null;
  const sorted = [...sessions].sort(
    (a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time),
  );
  return (
    sorted.find(
      (s) => timeToMinutes(s.start_time) <= nowMinutes && nowMinutes < timeToMinutes(s.end_time),
    ) ??
    sorted.find((s) => timeToMinutes(s.start_time) > nowMinutes) ??
    sorted[0] ??
    null
  );
}
