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
