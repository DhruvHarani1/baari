import { MESSAGES } from './messages.ts';

export type Language = keyof typeof MESSAGES;
type Key = keyof (typeof MESSAGES)['en'];

/** One claimed row from public.claim_notifications(). */
export interface OutboxItem {
  id: string;
  channel: 'push' | 'sms' | 'whatsapp';
  template: 'n_away' | 'your_turn' | 'skipped' | 'walkin_link' | 'session_cancelled';
  phone: string | null;
  language: string;
  push_tokens: string[];
  payload: {
    token_id?: string;
    queue_id?: string;
    token_no?: number;
    ahead?: number;
    clinic_name?: string;
    doctor_name?: string;
    public_code?: string;
  };
}

const BODY: Record<OutboxItem['template'], Key> = {
  n_away: 'push.away.body',
  your_turn: 'push.yourTurn.body',
  skipped: 'push.skipped.body',
  session_cancelled: 'push.sessionCancelled.body',
  walkin_link: 'sms.walkinLink',
};

export function t(lang: string, key: Key, params: Record<string, string | number> = {}): string {
  const dict = (MESSAGES as Record<string, Record<Key, string>>)[lang] ?? MESSAGES.en;
  return (dict[key] ?? MESSAGES.en[key]).replace(/\{(\w+)\}/g, (m, name: string) =>
    name in params ? String(params[name]) : m,
  );
}

/** Title and body of the message for this notification, in the patient's language. */
export function render(item: OutboxItem, appUrl: string): { title: string; body: string } {
  const p = item.payload;
  const params = {
    token: p.token_no ?? '',
    ahead: p.ahead ?? 0,
    clinic: p.clinic_name ?? '',
    url: p.public_code ? `${appUrl.replace(/\/+$/, '')}/t/${p.public_code}` : appUrl,
  };
  return {
    title: t(item.language, 'push.title'),
    body: t(item.language, BODY[item.template], params),
  };
}
