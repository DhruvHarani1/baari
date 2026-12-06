// Razorpay → Baari subscription events. Configure in Razorpay Dashboard → Webhooks:
//   URL: https://<project>.supabase.co/functions/v1/razorpay-webhook
//   Secret: same value as the RAZORPAY_WEBHOOK_SECRET Supabase secret
//   Events: subscription.activated, .charged, .pending, .halted, .cancelled, .completed, .resumed
// The signature is checked on the raw body; each event id is applied once (billing_events).
import { serviceRpc } from '../_shared/db.ts';
import { validWebhookSignature } from '../_shared/razorpay.ts';

const SECRET = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');

interface WebhookBody {
  event: string;
  created_at?: number;
  payload: {
    subscription?: { entity: Record<string, unknown> };
    payment?: { entity: Record<string, unknown> };
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  if (!SECRET) return new Response('not configured', { status: 503 });
  const raw = await req.text();
  if (!(await validWebhookSignature(raw, req.headers.get('x-razorpay-signature'), SECRET))) {
    return new Response('invalid signature', { status: 401 });
  }
  const body = JSON.parse(raw) as WebhookBody;
  const subscription = body.payload.subscription?.entity;
  if (!body.event.startsWith('subscription.') || !subscription) {
    return Response.json({ ignored: true }); // other events are not subscribed to
  }
  // Razorpay sends a unique id per event; fall back to a stable hash of the body.
  const eventId =
    req.headers.get('x-razorpay-event-id') ??
    [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  try {
    const applied = await serviceRpc<boolean>('billing_apply_event', {
      p_event_id: eventId,
      p_event: body.event,
      p_subscription: subscription,
      p_payment: body.payload.payment?.entity ?? null,
    });
    return Response.json({ applied });
  } catch (e) {
    console.error('webhook error', body.event, (e as Error).message);
    return new Response('retry later', { status: 500 }); // Razorpay retries
  }
});
