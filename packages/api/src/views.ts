import type { Database } from './database.types';

export type TokenStatus = Database['public']['Enums']['token_status'];
export type QueueStatus = Database['public']['Enums']['queue_status'];
export type MemberRole = Database['public']['Enums']['member_role'];
export type OrgType = Database['public']['Enums']['org_type'];
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];

/** Shape of private.queue_state(): also the realtime broadcast payload. */
export interface QueueState {
  queue_id: string;
  date: string;
  status: QueueStatus;
  paused_message: string | null;
  bookings_closed: boolean;
  current_token_no: number | null;
  version: number;
  waiting_count: number;
}

/** Shape of private.token_status_json(): patient live screen / tracking page. No names. */
export interface TokenStatusView {
  token_id: string;
  token_no: number;
  status: TokenStatus;
  /** Absent on the public tracking endpoint. */
  public_code?: string;
  arrived: boolean;
  /** People ahead; null once the token is no longer waiting. */
  ahead: number | null;
  avg_consult_minutes: number;
  clinic_name: string;
  doctor_name: string;
  session_name: string;
  session_start: string;
  session_end: string;
  queue: QueueState;
}

/** A token as its owner sees it (adds who it is for; never on the public link). */
export interface MyTokenView extends TokenStatusView {
  person_name: string | null;
  clinic_slug: string;
  notify_thresholds: number[];
  date: string;
}

export type SessionTodayStatus =
  | 'open'
  | 'not_open_yet'
  | 'walkin_only'
  | 'bookings_closed'
  | 'full'
  | 'ended'
  | 'closed'
  | 'doctor_away';

export interface SessionToday {
  session_id: string;
  name: string;
  start_time: string;
  end_time: string;
  opens_at: string;
  status: SessionTodayStatus;
  paused: boolean;
  queue_id: string | null;
  current_token_no: number | null;
  waiting_count: number;
}

export interface ClinicPage {
  clinic_id: string;
  slug: string;
  name: string;
  address_line: string | null;
  city: string | null;
  pincode: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  /** False when the clinic's subscription has lapsed: page shows but booking is off. */
  accepting: boolean;
  doctors: {
    doctor_id: string;
    name: string;
    speciality: string | null;
    qualification: string | null;
    sessions: SessionToday[];
  }[];
}

export interface CallNextResult extends QueueState {
  action_id: string;
  called_token_id: string | null;
  called_token_no: number | null;
}

export interface SnapshotToken {
  id: string;
  token_no: number;
  status: TokenStatus;
  source: Database['public']['Enums']['token_source'];
  is_priority: boolean;
  name: string | null;
  /** Masked, e.g. "+91 ••••••3210". */
  phone: string | null;
  arrived_at: string | null;
  called_at: string | null;
}

export interface QueueSnapshot extends QueueState {
  tokens: SnapshotToken[];
}

export interface WalkinResult {
  token_id: string;
  token_no: number;
  public_code: string;
  queue: QueueState;
}

export interface OrgMembers {
  members: {
    membership_id: string;
    profile_id: string;
    role: MemberRole;
    status: Database['public']['Enums']['membership_status'];
    name: string | null;
    phone: string | null;
    email: string | null;
  }[];
  invites: {
    invite_id: string;
    role: MemberRole;
    phone: string | null;
    email: string | null;
    expires_at: string;
  }[];
}

export type OrgStatus = Database['public']['Enums']['org_status'];
export type SubscriptionStatus = Database['public']['Enums']['subscription_status'];

export interface PlanView {
  code: string;
  name: string;
  price_paise_monthly: number;
  price_paise_yearly: number;
  max_doctors: number;
  max_staff: number;
  included_messages: number;
  features: Record<string, boolean>;
}

export interface BillingView {
  status: SubscriptionStatus;
  /** Whether the clinic can run (trial, paid, or admin override). */
  ok: boolean;
  plan_code: string;
  billing_interval: 'monthly' | 'yearly';
  trial_ends_at: string | null;
  current_period_end: string | null;
  override_until: string | null;
  cancel_at_period_end: boolean;
  has_razorpay: boolean;
  pending_plan_code: string | null;
  /** "manual": pay by UPI and an admin confirms; "razorpay": online subscription. */
  payment_mode: PaymentMode;
  /** Where to pay in manual mode; null until the founder sets a UPI ID. */
  upi: { vpa: string; payee: string } | null;
  plans: PlanView[];
  payments: {
    amount_paise: number;
    gst_paise: number;
    status: string;
    invoice_number: string | null;
    paid_at: string | null;
  }[];
  upi_claims: UpiClaim[];
}

export type PaymentMode = 'manual' | 'razorpay';
export type ManualPaymentStatus = Database['public']['Enums']['manual_payment_status'];

export interface UpiClaim {
  id: string;
  plan_code: string;
  billing_interval: 'monthly' | 'yearly';
  amount_paise: number;
  reference: string;
  status: ManualPaymentStatus;
  review_note: string | null;
  created_at: string;
  paid_until: string | null;
}

export interface AdminManualPayment {
  id: string;
  organization_id: string;
  organization_name: string;
  plan_code: string;
  plan_name: string;
  billing_interval: 'monthly' | 'yearly';
  amount_paise: number;
  reference: string;
  status: ManualPaymentStatus;
  submitted_by_name: string | null;
  submitted_by_email: string | null;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
  paid_until: string | null;
}

export interface PlatformSettings {
  payment_mode: PaymentMode;
  upi: { vpa: string | null; payee: string | null };
}

export interface AdminOrganization {
  organization_id: string;
  name: string;
  type: OrgType;
  status: OrgStatus;
  created_at: string;
  verified_at: string | null;
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  clinics: { clinic_id: string; name: string; city: string | null; slug: string }[];
  doctors: {
    name: string;
    registration_number: string | null;
    registration_council: string | null;
  }[];
  plan_code: string | null;
  subscription_status: SubscriptionStatus | null;
  trial_ends_at: string | null;
  override_until: string | null;
  tokens_7d: number;
}

export interface AdminClinicOverview {
  clinic_id: string;
  name: string;
  slug: string;
  city: string | null;
  local_time: string;
  queues: {
    doctor: string;
    session: string;
    state: QueueState;
    counts: Record<string, number> | null;
    last_events: { type: string; at: string; token_no: number }[];
  }[];
  notifications_24h: Record<string, number> | null;
}

export interface AdminMetrics {
  organizations: Record<string, number> | null;
  subscriptions: Record<string, number> | null;
  paying: number;
  pending_upi_payments: number;
  mrr_paise: number;
  tokens_today: number;
  tokens_7d: number;
  active_clinics_7d: number;
  notifications_24h: Record<string, number> | null;
}

export interface DisplayPanel {
  queue_id: string;
  doctor_name: string;
  session_name: string;
  status: QueueStatus;
  paused_message: string | null;
  current_token_no: number | null;
  version: number;
  next: number[];
}

export interface DisplayView {
  clinic_name: string;
  locked: boolean;
  screen_name?: string;
  language?: 'en' | 'hi';
  voice_enabled?: boolean;
  panels?: DisplayPanel[];
}

export interface ReportRow {
  date: string;
  doctor_id: string;
  doctor_name: string;
  tokens: number;
  seen: number;
  no_shows: number;
  cancelled: number;
  walkins: number;
  from_app: number;
  avg_wait_minutes: number | null;
  avg_consult_minutes: number | null;
}
