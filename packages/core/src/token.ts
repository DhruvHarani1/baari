/**
 * Token lifecycle. Mirrors the `token_status` enum in the database (see docs/PLAN.md §8.3).
 *
 *   booked ──arrive──▶ arrived ──next──▶ called ──next──▶ done
 *     │                  │  ▲              │
 *     │                  │  └───recall─────┤
 *     │                  └──skip──▶ skipped ──recall──▶ arrived
 *     └──(session ends)──▶ no_show                cancelled
 */
export const TOKEN_STATUSES = [
  'booked',
  'arrived',
  'called',
  'done',
  'skipped',
  'cancelled',
  'no_show',
] as const;

export type TokenStatus = (typeof TOKEN_STATUSES)[number];

/** Statuses of a token that is still waiting to be seen. */
export const WAITING_STATUSES: readonly TokenStatus[] = ['booked', 'arrived'];

/** Statuses that count as "still in the queue" (waiting or being seen right now). */
export const ACTIVE_STATUSES: readonly TokenStatus[] = ['booked', 'arrived', 'called'];

export function isWaiting(status: TokenStatus): boolean {
  return WAITING_STATUSES.includes(status);
}

export function isActive(status: TokenStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** How the receptionist's NEXT button chooses the next patient (a clinic setting). */
export type CallingMode = 'arrived_only' | 'strict';

export interface QueueToken {
  id: string;
  tokenNo: number;
  status: TokenStatus;
  /**
   * Order in the queue. Normally equal to tokenNo; priority and recalled tokens get a smaller
   * key so they move up without renumbering anyone.
   */
  sortKey: number;
}

/**
 * Number of people who will be seen before `token`.
 *
 * Never computed as `myNo - currentNo`: cancelled, skipped and finished tokens do not count,
 * and priority tokens can jump ahead. Only waiting tokens with a smaller sort key count.
 * Returns null if the token is no longer waiting.
 */
export function peopleAhead(tokens: readonly QueueToken[], token: QueueToken): number | null {
  if (!isWaiting(token.status)) return null;
  let count = 0;
  for (const t of tokens) {
    if (t.id !== token.id && isWaiting(t.status) && t.sortKey < token.sortKey) count++;
  }
  return count;
}

/** The token the NEXT button would call, or null if nobody eligible is waiting. */
export function nextToCall(tokens: readonly QueueToken[], mode: CallingMode): QueueToken | null {
  const eligible = mode === 'arrived_only' ? ['arrived'] : WAITING_STATUSES;
  let best: QueueToken | null = null;
  for (const t of tokens) {
    if (eligible.includes(t.status) && (best === null || t.sortKey < best.sortKey)) best = t;
  }
  return best;
}

/** Default "notify me when N people are ahead" thresholds. */
export const DEFAULT_NOTIFY_THRESHOLDS: readonly number[] = [5, 3, 1];

/**
 * Thresholds a patient has just reached after the queue moved from `before` to `after`
 * people ahead. Used to decide which notifications to send, so each threshold fires once.
 */
export function crossedThresholds(
  before: number,
  after: number,
  thresholds: readonly number[] = DEFAULT_NOTIFY_THRESHOLDS,
): number[] {
  return thresholds.filter((n) => after <= n && before > n).sort((a, b) => b - a);
}
