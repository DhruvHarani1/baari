// Verifies Standard Webhooks signatures (used by Supabase Auth hooks).
// Secret format: "v1,whsec_<base64>"; header "webhook-signature" holds "v1,<base64sig> ...".
export async function verifyStandardWebhook(
  body: string,
  headers: Headers,
  secret: string,
  toleranceSeconds = 300,
): Promise<boolean> {
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatures = headers.get('webhook-signature');
  if (!id || !timestamp || !signatures) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSeconds) return false;

  const raw = secret.replace(/^v1,/, '').replace(/^whsec_/, '');
  const keyBytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${id}.${timestamp}.${body}`),
  );
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return signatures
    .split(' ')
    .map((s) => s.split(',')[1])
    .some((sig) => sig !== undefined && timingSafeEqual(sig, expected));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
