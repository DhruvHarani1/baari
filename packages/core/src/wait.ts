/** Wait-time estimates (docs/PLAN.md §5.6). Always shown as a range, never as a promise. */

export const MIN_CONSULT_MINUTES = 1;
export const MAX_CONSULT_MINUTES = 60;

/** Weight of the newest consult duration in the moving average. */
export const EWMA_ALPHA = 0.2;

export interface WaitEstimate {
  /** Lower bound in minutes. */
  min: number;
  /** Upper bound in minutes. */
  max: number;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

/**
 * Update a doctor's average consult time with one observed consult.
 * Outliers (a consult far longer than usual, e.g. the doctor left for lunch) are clamped
 * so one bad sample cannot wreck the estimate.
 */
export function updateAverageConsult(
  currentAvg: number,
  observedMinutes: number,
  alpha: number = EWMA_ALPHA,
): number {
  if (!Number.isFinite(observedMinutes) || observedMinutes <= 0) return currentAvg;
  const capped = clamp(
    observedMinutes,
    MIN_CONSULT_MINUTES,
    Math.min(MAX_CONSULT_MINUTES, currentAvg * 4),
  );
  const next = alpha * capped + (1 - alpha) * currentAvg;
  return Math.round(clamp(next, MIN_CONSULT_MINUTES, MAX_CONSULT_MINUTES) * 100) / 100;
}

/**
 * Estimated wait for someone with `ahead` people in front of them.
 * The range widens with the queue length because uncertainty adds up.
 */
export function estimateWait(ahead: number, avgConsultMinutes: number): WaitEstimate {
  if (ahead <= 0) return { min: 0, max: 0 };
  const expected = ahead * clamp(avgConsultMinutes, MIN_CONSULT_MINUTES, MAX_CONSULT_MINUTES);
  const spread = Math.max(5, expected * 0.15);
  const roundTo5 = (n: number) => Math.max(0, Math.round(n / 5) * 5);
  const min = roundTo5(expected - spread);
  const max = Math.max(min + 5, roundTo5(expected + spread));
  return { min, max };
}
