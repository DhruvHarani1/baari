/**
 * Error codes raised by the database functions (private.fail('<code>') in supabase/migrations).
 * A test checks this list against the migrations, and that every code has a translated message
 * (`error.<code>` in @baari/i18n).
 */
export const BACKEND_ERROR_CODES = [
  'already_admitted',
  'already_booked',
  'bed_occupied',
  'bill_empty',
  'bill_not_editable',
  'booking_not_open_yet',
  'bookings_closed',
  'cannot_remove_owner',
  'clinic_not_accepting_bookings',
  'daily_booking_limit',
  'doctor_limit_reached',
  'doctor_unavailable',
  'duplicate_name',
  'encounter_closed',
  'insufficient_stock',
  'invalid_code',
  'invalid_input',
  'invalid_role',
  'invalid_state',
  'invalid_token_state',
  'not_allowed',
  'not_authenticated',
  'not_found',
  'nothing_to_undo',
  'organization_limit_reached',
  'organization_not_found',
  'organization_suspended',
  'owner_must_transfer',
  'payment_exceeds_due',
  'payment_reference_used',
  'payments_not_configured',
  'person_not_found',
  'plan_feature_unavailable',
  'queue_closed',
  'queue_full',
  'refund_first',
  'remote_booking_disabled',
  'session_ended',
  'session_not_found',
  'session_not_today',
  'slot_taken',
  'staff_limit_reached',
  'subscription_inactive',
  'token_not_cancellable',
  'token_not_found',
  'token_not_today',
  'too_many_pending_payments',
  'undo_expired',
  'version_conflict',
] as const;

export type BackendErrorCode = (typeof BACKEND_ERROR_CODES)[number];
/** Codes returned by the billing Edge Function (supabase/functions/billing). */
export const BILLING_ERROR_CODES = [
  'already_subscribed',
  'plan_change_contact_support',
  'billing_not_configured',
  'nothing_to_cancel',
] as const;
export type BillingErrorCode = (typeof BILLING_ERROR_CODES)[number];

/** Codes the client adds: no connection, or something unexpected. */
export type ErrorCode = BackendErrorCode | BillingErrorCode | 'network' | 'unknown';

export function isErrorCode(value: unknown): value is ErrorCode {
  return (
    typeof value === 'string' &&
    ([...BACKEND_ERROR_CODES, ...BILLING_ERROR_CODES, 'network', 'unknown'] as string[]).includes(
      value,
    )
  );
}

export class BaariError extends Error {
  override name = 'BaariError';
  constructor(
    public readonly code: ErrorCode,
    /** Original message, for logs only. Never show it to users; translate `code` instead. */
    public readonly detail?: string,
  ) {
    super(code);
  }
}

function isBackendCode(value: string): value is BackendErrorCode {
  return (BACKEND_ERROR_CODES as readonly string[]).includes(value);
}

/** Convert a Supabase/PostgREST/fetch error into a BaariError with a translatable code. */
export function toBaariError(error: unknown): BaariError {
  if (error instanceof BaariError) return error;
  const e = (error ?? {}) as { code?: string; message?: string; name?: string };
  const message = typeof e.message === 'string' ? e.message : String(error);
  if (e.code === 'P0001' && isBackendCode(message)) return new BaariError(message, message);
  if (e.name === 'TypeError' || /network|fetch|Failed to fetch|timeout/i.test(message)) {
    return new BaariError('network', message);
  }
  if (e.code === '42501') return new BaariError('not_allowed', message);
  return new BaariError('unknown', message);
}
