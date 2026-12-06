// Razorpay REST API (https://razorpay.com/docs/api/payments/subscriptions/). Keys are Supabase
// secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET; never sent to the app.
const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID');
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET');

export const razorpayConfigured = () => !!KEY_ID && !!KEY_SECRET;

export async function razorpay<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      authorization: `Basic ${btoa(`${KEY_ID}:${KEY_SECRET}`)}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`razorpay ${method} ${path.split('/')[1]}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** HMAC-SHA256 hex of the raw webhook body, compared in constant time. */
export async function validWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string,
) {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody)),
  );
  const expected = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
