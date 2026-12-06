// Billing for clinic owners (called from the app with the owner's login).
//   POST { action: 'subscribe', organization_id, plan_code, interval }  -> { url }
//   POST { action: 'cancel', organization_id }                           -> { ok: true }
// The app opens `url` (Razorpay's hosted page) to pay; activation arrives by webhook.
import { RpcError, serviceRpc, userRpc } from '../_shared/db.ts';
import { razorpay, razorpayConfigured } from '../_shared/razorpay.ts';

// Razorpay plan ids, created once with scripts/razorpay-create-plans.mjs:
// {"starter_monthly":"plan_...","starter_yearly":"plan_...","clinic_monthly":"plan_...","clinic_yearly":"plan_..."}
const PLAN_IDS = JSON.parse(Deno.env.get('RAZORPAY_PLANS') ?? '{}') as Record<string, string>;

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

interface Prepared {
  organization_id: string;
  plan_code: string;
  interval: 'monthly' | 'yearly';
  status: string;
  razorpay_subscription_id: string | null;
  same_plan: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const jwt = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!jwt) return reply({ error: 'not_authenticated' }, 401);
  if (!razorpayConfigured()) return reply({ error: 'billing_not_configured' }, 503);

  try {
    const body = (await req.json()) as {
      action?: string;
      organization_id?: string;
      plan_code?: string;
      interval?: string;
    };

    if (body.action === 'subscribe') {
      // Checks the caller owns the organisation and records the plan they chose.
      const prep = await userRpc<Prepared>(jwt, 'billing_prepare', {
        p_org: body.organization_id,
        p_plan_code: body.plan_code,
        p_interval: body.interval,
      });
      if (['active', 'past_due'].includes(prep.status) && prep.razorpay_subscription_id) {
        return reply(
          { error: prep.same_plan ? 'already_subscribed' : 'plan_change_contact_support' },
          409,
        );
      }
      const planId = PLAN_IDS[`${prep.plan_code}_${prep.interval}`];
      if (!planId) return reply({ error: 'billing_not_configured' }, 503);
      const sub = await razorpay<{ id: string; short_url: string }>('POST', '/subscriptions', {
        plan_id: planId,
        total_count: prep.interval === 'yearly' ? 10 : 120,
        quantity: 1,
        customer_notify: 1,
        notes: { organization_id: prep.organization_id },
      });
      await serviceRpc('billing_attach_subscription', {
        p_org: prep.organization_id,
        p_razorpay_subscription_id: sub.id,
      });
      return reply({ url: sub.short_url });
    }

    if (body.action === 'cancel') {
      const prep = await userRpc<Prepared>(jwt, 'billing_prepare', {
        p_org: body.organization_id,
        p_plan_code: 'starter', // ownership check only; the pending plan is ignored on cancel
        p_interval: 'monthly',
      });
      if (!prep.razorpay_subscription_id) return reply({ error: 'nothing_to_cancel' }, 409);
      await razorpay('POST', `/subscriptions/${prep.razorpay_subscription_id}/cancel`, {
        cancel_at_cycle_end: 1,
      });
      await serviceRpc('billing_mark_cancelling', { p_org: prep.organization_id });
      return reply({ ok: true });
    }

    return reply({ error: 'invalid_input' }, 400);
  } catch (e) {
    if (e instanceof RpcError && e.code)
      return reply({ error: e.code }, e.status === 401 ? 401 : 400);
    console.error('billing error', (e as Error).message);
    return reply({ error: 'unknown' }, 500);
  }
});
