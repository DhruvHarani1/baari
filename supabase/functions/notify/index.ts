// Notification worker: sends queued notifications (public.notification_outbox).
// Runs every few seconds from pg_cron (see docs/runbooks/deploy.md). Push goes through Expo's push
// service (FCM on Android); SMS/WhatsApp through MSG91 once its keys and DLT templates exist.
// Never logs phone numbers or message bodies.
import { render, type OutboxItem } from '../_shared/render.ts';

const APP_URL = Deno.env.get('APP_URL') ?? 'https://app.baari.in';
const CRON_SECRET = Deno.env.get('NOTIFY_CRON_SECRET');
const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN');
const MSG91_AUTH_KEY = Deno.env.get('MSG91_AUTH_KEY');
const MSG91_TEMPLATES: Partial<Record<OutboxItem['template'], string | undefined>> = {
  walkin_link: Deno.env.get('MSG91_TEMPLATE_WALKIN_LINK'),
  your_turn: Deno.env.get('MSG91_TEMPLATE_YOUR_TURN'),
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/** Calls a database function with the service role (no client library: nothing to download). */
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SERVICE_KEY,
      authorization: `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${fn} failed: HTTP ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

type Outcome = { ok: true } | { ok: false; error: string };

async function sendPush(item: OutboxItem): Promise<Outcome> {
  if (item.push_tokens.length === 0) return { ok: false, error: 'permanent:no_device' };
  const { title, body } = render(item, APP_URL);
  const messages = item.push_tokens.map((to) => ({
    to,
    title,
    body,
    sound: 'default',
    priority: 'high',
    channelId: 'queue',
    data: { token_id: item.payload.token_id, queue_id: item.payload.queue_id },
  }));
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...(EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(messages),
  });
  if (!res.ok) return { ok: false, error: `push_http_${res.status}` };
  const { data } = (await res.json()) as {
    data: { status: 'ok' | 'error'; details?: { error?: string } }[];
  };
  const dead = item.push_tokens.filter(
    (_, i) => data[i]?.status === 'error' && data[i]?.details?.error === 'DeviceNotRegistered',
  );
  if (dead.length) await rpc('remove_push_tokens', { p_tokens: dead });
  if (data.some((d) => d.status === 'ok')) return { ok: true };
  return {
    ok: false,
    error: dead.length === item.push_tokens.length ? 'permanent:no_device' : 'push_failed',
  };
}

async function sendSms(item: OutboxItem): Promise<Outcome> {
  const template = MSG91_TEMPLATES[item.template];
  if (!MSG91_AUTH_KEY || !template) return { ok: false, error: 'permanent:channel_not_configured' };
  if (!item.phone) return { ok: false, error: 'permanent:no_phone' };
  const p = item.payload;
  const res = await fetch('https://control.msg91.com/api/v5/flow', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authkey: MSG91_AUTH_KEY },
    body: JSON.stringify({
      template_id: template,
      short_url: '0',
      recipients: [
        {
          mobiles: item.phone.replace(/^\+/, ''),
          clinic: p.clinic_name ?? '',
          token: String(p.token_no ?? ''),
          url: p.public_code ? `${APP_URL}/t/${p.public_code}` : APP_URL,
        },
      ],
    }),
  });
  return res.ok ? { ok: true } : { ok: false, error: `sms_http_${res.status}` };
}

async function runOnce(): Promise<{ claimed: number; sent: number; failed: number }> {
  const items = (await rpc<OutboxItem[] | null>('claim_notifications', { p_limit: 100 })) ?? [];
  let sent = 0;
  await Promise.all(
    items.map(async (item) => {
      let outcome: Outcome;
      try {
        outcome = item.channel === 'push' ? await sendPush(item) : await sendSms(item);
      } catch (e) {
        outcome = { ok: false, error: `exception:${(e as Error).name}` };
      }
      if (outcome.ok) sent++;
      await rpc('complete_notification', {
        p_id: item.id,
        p_ok: outcome.ok,
        p_error: outcome.ok ? null : outcome.error,
      });
    }),
  );
  return { claimed: items.length, sent, failed: items.length - sent };
}

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get('x-baari-cron-secret') !== CRON_SECRET) {
    return new Response('forbidden', { status: 403 });
  }
  try {
    const result = await runOnce();
    if (result.claimed) console.log('notify', JSON.stringify(result));
    return Response.json(result);
  } catch (e) {
    console.error('notify error', (e as Error).message);
    return Response.json({ error: 'internal' }, { status: 500 });
  }
});
