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
  }[];
  invites: { invite_id: string; role: MemberRole; phone: string; expires_at: string }[];
}
