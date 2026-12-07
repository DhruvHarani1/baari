import type { BaariClient } from './client';
import type { Database } from './database.types';
import { BaariError, isErrorCode, toBaariError } from './errors';
import type {
  AdminClinicOverview,
  AdminMetrics,
  AdminManualPayment,
  AdminOrganization,
  BillingView,
  ManualPaymentStatus,
  PlatformSettings,
  DisplayView,
  ReportRow,
  OrgStatus,
  CallNextResult,
  ClinicPage,
  MyTokenView,
  OrgType,
  QueueSnapshot,
  QueueState,
  TokenStatusView,
  WalkinResult,
  MemberRole,
  OrgMembers,
} from './views';

type Fns = Database['public']['Functions'];

/** Random id for idempotent retries (same id = same action, never applied twice). */
export function newRequestId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

async function call<T, F extends keyof Fns>(
  client: BaariClient,
  fn: F,
  args: Fns[F]['Args'],
): Promise<T> {
  let result;
  try {
    // The generated types know the arguments; results are JSON we describe in views.ts.
    result = await client.rpc(fn as never, args as never);
  } catch (e) {
    throw toBaariError(e);
  }
  if (result.error) throw toBaariError(result.error);
  return result.data as T;
}

/** Calls the billing Edge Function; its errors come back as `{ error: code }`. */
async function invokeBilling<T>(client: BaariClient, body: Record<string, unknown>): Promise<T> {
  let result;
  try {
    result = await client.functions.invoke('billing', { body });
  } catch (e) {
    throw toBaariError(e);
  }
  if (result.error) {
    const response = (result.error as { context?: { json?: () => Promise<unknown> } }).context;
    let code: unknown = null;
    try {
      code = ((await response?.json?.()) as { error?: unknown } | undefined)?.error;
    } catch {
      // body was not JSON
    }
    throw isErrorCode(code) ? new BaariError(code) : toBaariError(result.error);
  }
  return result.data as T;
}

/** Every backend operation the apps use. Apps never call client.rpc or write tables directly. */
export function baariApi(client: BaariClient) {
  return {
    // Organisation
    createOrganization: (name: string, type: OrgType, clinic: Record<string, unknown> = {}) =>
      call<{ organization_id: string; clinic_id: string }, 'create_organization'>(
        client,
        'create_organization',
        {
          p_name: name,
          p_type: type,
          p_clinic: clinic as never,
        },
      ),
    inviteMember: (orgId: string, phone: string, role: Exclude<MemberRole, 'owner'>) =>
      call<string, 'invite_member'>(client, 'invite_member', {
        p_org: orgId,
        p_phone: phone,
        p_role: role,
      }),
    inviteMemberByEmail: (orgId: string, email: string, role: Exclude<MemberRole, 'owner'>) =>
      call<string, 'invite_member_by_email'>(client, 'invite_member_by_email', {
        p_org: orgId,
        p_email: email,
        p_role: role,
      }),
    getOrgMembers: (orgId: string) =>
      call<OrgMembers, 'get_org_members'>(client, 'get_org_members', { p_org: orgId }),
    acceptMyInvites: () => call<number, 'accept_my_invites'>(client, 'accept_my_invites', {}),
    removeMember: (membershipId: string) =>
      call<void, 'remove_member'>(client, 'remove_member', { p_membership_id: membershipId }),
    setOrganizationStatus: (orgId: string, status: Database['public']['Enums']['org_status']) =>
      call<void, 'set_organization_status'>(client, 'set_organization_status', {
        p_org: orgId,
        p_status: status,
      }),

    // Patient
    bookToken: (sessionId: string, personId: string, requestId = newRequestId()) =>
      call<TokenStatusView, 'book_token'>(client, 'book_token', {
        p_session_id: sessionId,
        p_person_id: personId,
        p_request_id: requestId,
      }),
    checkIn: (tokenId: string) =>
      call<TokenStatusView, 'check_in'>(client, 'check_in', { p_token_id: tokenId }),
    checkInAtClinic: (deskCode: string) =>
      call<number, 'check_in_at_clinic'>(client, 'check_in_at_clinic', { p_desk_code: deskCode }),
    cancelToken: (tokenId: string) =>
      call<TokenStatusView, 'cancel_token'>(client, 'cancel_token', { p_token_id: tokenId }),
    getMyTokens: () => call<MyTokenView[], 'get_my_tokens'>(client, 'get_my_tokens', {}),
    getMyToken: (tokenId: string) =>
      call<MyTokenView | null, 'get_my_token'>(client, 'get_my_token', { p_token_id: tokenId }),
    getMyVisits: (limit = 30) =>
      call<MyTokenView[], 'get_my_visits'>(client, 'get_my_visits', { p_limit: limit }),
    setTokenThresholds: (tokenId: string, thresholds: number[]) =>
      call<MyTokenView, 'set_token_thresholds'>(client, 'set_token_thresholds', {
        p_token_id: tokenId,
        p_thresholds: thresholds,
      }),
    getClinicPage: (slug: string) =>
      call<ClinicPage | null, 'get_clinic_page'>(client, 'get_clinic_page', { p_slug: slug }),
    registerDevice: (platform: 'android' | 'ios' | 'web', pushToken: string) =>
      call<void, 'register_device'>(client, 'register_device', {
        p_platform: platform,
        p_push_token: pushToken,
      }),
    unregisterDevice: (pushToken: string) =>
      call<void, 'unregister_device'>(client, 'unregister_device', { p_push_token: pushToken }),
    deleteMyAccount: () => call<void, 'delete_my_account'>(client, 'delete_my_account', {}),

    // TV display (public, by secret code) and reports
    getDisplay: (code: string) =>
      call<DisplayView | null, 'get_display'>(client, 'get_display', { p_code: code }),
    getClinicReport: (clinicId: string, from: string, to: string) =>
      call<ReportRow[], 'get_clinic_report'>(client, 'get_clinic_report', {
        p_clinic: clinicId,
        p_from: from,
        p_to: to,
      }),

    // Billing (owner)
    getBilling: (orgId: string) =>
      call<BillingView, 'get_billing'>(client, 'get_billing', { p_org: orgId }),
    startSubscription: (orgId: string, planCode: string, interval: 'monthly' | 'yearly') =>
      invokeBilling<{ url: string }>(client, {
        action: 'subscribe',
        organization_id: orgId,
        plan_code: planCode,
        interval,
      }),
    cancelSubscription: (orgId: string) =>
      invokeBilling<{ ok: true }>(client, { action: 'cancel', organization_id: orgId }),
    /** Manual mode: the owner reports a UPI payment; an admin confirms it. */
    claimUpiPayment: (
      orgId: string,
      planCode: string,
      interval: 'monthly' | 'yearly',
      reference: string,
    ) =>
      call<string, 'billing_claim_upi'>(client, 'billing_claim_upi', {
        p_org: orgId,
        p_plan_code: planCode,
        p_interval: interval,
        p_reference: reference,
      }),

    // Platform admin
    adminListOrganizations: (status: OrgStatus | null, search: string | null) =>
      call<AdminOrganization[], 'admin_list_organizations'>(client, 'admin_list_organizations', {
        p_status: status ?? undefined,
        p_search: search ?? undefined,
      }),
    adminSetOrganizationStatus: (orgId: string, status: OrgStatus) =>
      call<void, 'set_organization_status'>(client, 'set_organization_status', {
        p_org: orgId,
        p_status: status,
      }),
    adminOverrideSubscription: (
      orgId: string,
      planCode: string,
      until: string | null,
      note: string,
    ) =>
      call<void, 'admin_override_subscription'>(client, 'admin_override_subscription', {
        p_org: orgId,
        p_plan_code: planCode,
        p_until: until ?? undefined,
        p_note: note,
      } as never),
    adminClinicOverview: (clinicId: string) =>
      call<AdminClinicOverview | null, 'admin_clinic_overview'>(client, 'admin_clinic_overview', {
        p_clinic: clinicId,
      }),
    adminListManualPayments: (status: ManualPaymentStatus = 'pending') =>
      call<AdminManualPayment[], 'admin_list_manual_payments'>(
        client,
        'admin_list_manual_payments',
        { p_status: status },
      ),
    adminReviewManualPayment: (id: string, approve: boolean, note?: string) =>
      call<{ status: ManualPaymentStatus; paid_until?: string }, 'admin_review_manual_payment'>(
        client,
        'admin_review_manual_payment',
        { p_id: id, p_approve: approve, p_note: note },
      ),
    adminGetSettings: () =>
      call<PlatformSettings, 'admin_get_settings'>(client, 'admin_get_settings', {}),
    adminSetUpi: (vpa: string, payee: string) =>
      call<void, 'admin_set_upi'>(client, 'admin_set_upi', { p_vpa: vpa, p_payee: payee }),
    adminMetrics: () => call<AdminMetrics, 'admin_metrics'>(client, 'admin_metrics', {}),
    getPublicTokenStatus: (code: string) =>
      call<TokenStatusView | null, 'get_public_token_status'>(client, 'get_public_token_status', {
        p_code: code,
      }),

    // Staff
    openTodayQueue: (sessionId: string) =>
      call<QueueState, 'open_today_queue'>(client, 'open_today_queue', { p_session_id: sessionId }),
    getQueueSnapshot: (queueId: string) =>
      call<QueueSnapshot, 'get_queue_snapshot'>(client, 'get_queue_snapshot', {
        p_queue_id: queueId,
      }),
    addWalkin: (
      sessionId: string,
      name: string,
      opts: { phone?: string; priority?: boolean; requestId?: string } = {},
    ) =>
      call<WalkinResult, 'add_walkin'>(client, 'add_walkin', {
        p_session_id: sessionId,
        p_name: name,
        p_phone: opts.phone,
        p_priority: opts.priority ?? false,
        p_request_id: opts.requestId ?? newRequestId(),
      }),
    callNext: (queueId: string, expectedVersion?: number, requestId = newRequestId()) =>
      call<CallNextResult, 'call_next'>(client, 'call_next', {
        p_queue_id: queueId,
        p_expected_version: expectedVersion,
        p_request_id: requestId,
      }),
    undoLast: (queueId: string) =>
      call<QueueState, 'undo_last'>(client, 'undo_last', { p_queue_id: queueId }),
    skipToken: (tokenId: string) =>
      call<QueueState, 'skip_token'>(client, 'skip_token', { p_token_id: tokenId }),
    recallToken: (tokenId: string) =>
      call<QueueState, 'recall_token'>(client, 'recall_token', { p_token_id: tokenId }),
    prioritizeToken: (tokenId: string) =>
      call<QueueState, 'prioritize_token'>(client, 'prioritize_token', { p_token_id: tokenId }),
    markArrived: (tokenId: string) =>
      call<QueueState, 'mark_arrived'>(client, 'mark_arrived', { p_token_id: tokenId }),
    pauseQueue: (queueId: string, message?: string) =>
      call<QueueState, 'pause_queue'>(client, 'pause_queue', {
        p_queue_id: queueId,
        p_message: message,
      }),
    resumeQueue: (queueId: string) =>
      call<QueueState, 'resume_queue'>(client, 'resume_queue', { p_queue_id: queueId }),
    setBookingsClosed: (queueId: string, closed: boolean) =>
      call<QueueState, 'set_bookings_closed'>(client, 'set_bookings_closed', {
        p_queue_id: queueId,
        p_closed: closed,
      }),
    closeQueue: (queueId: string) =>
      call<QueueState, 'close_queue'>(client, 'close_queue', { p_queue_id: queueId }),
  };
}

export type BaariApi = ReturnType<typeof baariApi>;
