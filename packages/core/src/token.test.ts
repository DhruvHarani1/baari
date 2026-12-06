import { describe, expect, it } from 'vitest';
import { crossedThresholds, nextToCall, peopleAhead, type QueueToken } from './token';

const t = (tokenNo: number, status: QueueToken['status'], sortKey = tokenNo): QueueToken => ({
  id: `t${tokenNo}`,
  tokenNo,
  status,
  sortKey,
});

describe('peopleAhead', () => {
  it('counts only waiting tokens ahead, not done/cancelled/skipped', () => {
    const tokens = [
      t(12, 'done'),
      t(13, 'called'),
      t(14, 'arrived'),
      t(15, 'cancelled'),
      t(16, 'skipped'),
      t(17, 'booked'),
      t(18, 'arrived'),
    ];
    expect(peopleAhead(tokens, tokens[6]!)).toBe(2); // 14 and 17
  });

  it('respects priority sort keys', () => {
    const tokens = [t(20, 'arrived'), t(21, 'arrived'), t(25, 'arrived', 19.5)];
    expect(peopleAhead(tokens, tokens[0]!)).toBe(1);
    expect(peopleAhead(tokens, tokens[2]!)).toBe(0);
  });

  it('returns null once the token is no longer waiting', () => {
    const tokens = [t(1, 'called')];
    expect(peopleAhead(tokens, tokens[0]!)).toBeNull();
  });
});

describe('nextToCall', () => {
  const tokens = [t(5, 'done'), t(6, 'booked'), t(7, 'arrived'), t(8, 'arrived')];

  it('arrived_only skips people still at home', () => {
    expect(nextToCall(tokens, 'arrived_only')?.tokenNo).toBe(7);
  });

  it('strict calls the lowest waiting number', () => {
    expect(nextToCall(tokens, 'strict')?.tokenNo).toBe(6);
  });

  it('returns null when nobody is waiting', () => {
    expect(nextToCall([t(1, 'done')], 'strict')).toBeNull();
  });
});

describe('crossedThresholds', () => {
  it('fires each threshold once as the queue moves', () => {
    expect(crossedThresholds(6, 5)).toEqual([5]);
    expect(crossedThresholds(5, 4)).toEqual([]);
    expect(crossedThresholds(4, 3)).toEqual([3]);
  });

  it('fires several thresholds when the queue jumps', () => {
    expect(crossedThresholds(6, 1)).toEqual([5, 3, 1]);
  });
});
