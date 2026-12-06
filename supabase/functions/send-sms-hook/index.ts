// Supabase Auth "Send SMS" hook: delivers login OTPs through MSG91 using the DLT-approved template
// "{#var#} is your Baari OTP. Do not share it with anyone." (docs/WHAT-I-NEED-FROM-YOU.md).
// Enable in Supabase → Authentication → Hooks → Send SMS → HTTPS → this function's URL; put the
// generated secret in SEND_SMS_HOOK_SECRET. Never logs the phone number or the code.
import { verifyStandardWebhook } from '../_shared/standard-webhook.ts';

const HOOK_SECRET = Deno.env.get('SEND_SMS_HOOK_SECRET');
const MSG91_AUTH_KEY = Deno.env.get('MSG91_AUTH_KEY');
const TEMPLATE_ID = Deno.env.get('MSG91_OTP_TEMPLATE_ID');

const fail = (message: string, status: number) =>
  Response.json({ error: { http_code: status, message } }, { status });

Deno.serve(async (req) => {
  if (!HOOK_SECRET || !MSG91_AUTH_KEY || !TEMPLATE_ID) return fail('SMS is not configured', 500);
  const body = await req.text();
  if (!(await verifyStandardWebhook(body, req.headers, HOOK_SECRET))) {
    return fail('invalid signature', 401);
  }
  const { user, sms } = JSON.parse(body) as { user: { phone: string }; sms: { otp: string } };
  const mobile = (user.phone ?? '').replace(/^\+/, '');
  if (!/^91[6-9][0-9]{9}$/.test(mobile))
    return fail('Only Indian mobile numbers are supported', 400);

  let res: Response;
  try {
    res = await fetch('https://control.msg91.com/api/v5/flow', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authkey: MSG91_AUTH_KEY },
      body: JSON.stringify({
        template_id: TEMPLATE_ID,
        short_url: '0',
        recipients: [{ mobiles: mobile, otp: sms.otp }],
      }),
    });
  } catch (e) {
    console.error('msg91 unreachable', (e as Error).name);
    return fail('Could not send the OTP. Please try again.', 502);
  }
  if (!res.ok) {
    console.error('msg91 otp send failed', res.status);
    return fail('Could not send the OTP. Please try again.', 502);
  }
  return Response.json({});
});
