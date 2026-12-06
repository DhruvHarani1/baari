import { describe, expect, it } from 'vitest';
import { formatTime12, isValidTime, pickCurrentSession, timeToMinutes, zonedNow } from './time';

describe('zonedNow', () => {
  it('converts to the clinic timezone', () => {
    // 2026-12-06 20:00 UTC = 2026-12-07 01:30 in India (Monday)
    expect(zonedNow('Asia/Kolkata', new Date('2026-12-06T20:00:00Z'))).toEqual({
      date: '2026-12-07',
      weekday: 1,
      minutes: 90,
    });
  });
});

describe('times', () => {
  it('parses and validates', () => {
    expect(timeToMinutes('09:30')).toBe(570);
    expect(timeToMinutes('17:00:00')).toBe(1020);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('9:05')).toBe(true);
  });

  it('formats 12-hour times', () => {
    expect(formatTime12('17:00:00')).toBe('5:00 PM');
    expect(formatTime12('00:15')).toBe('12:15 AM');
    expect(formatTime12('12:00')).toBe('12:00 PM');
  });
});

describe('pickCurrentSession', () => {
  const morning = { id: 'm', start_time: '09:00', end_time: '13:00' };
  const evening = { id: 'e', start_time: '17:00', end_time: '21:00' };

  it('prefers the running session, then the next, then the first', () => {
    expect(pickCurrentSession([evening, morning], 600)?.id).toBe('m');
    expect(pickCurrentSession([evening, morning], 900)?.id).toBe('e');
    expect(pickCurrentSession([evening, morning], 1300)?.id).toBe('m');
    expect(pickCurrentSession([], 0)).toBeNull();
  });
});
