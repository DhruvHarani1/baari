// Minimal database access for Edge Functions: PostgREST RPC over fetch (no client library needed).
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

export class RpcError extends Error {
  constructor(
    public fn: string,
    public status: number,
    public code: string | null,
  ) {
    super(`${fn} failed: HTTP ${status}${code ? ` (${code})` : ''}`);
  }
}

async function call<T>(fn: string, args: Record<string, unknown>, apikey: string, bearer: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey, authorization: `Bearer ${bearer}` },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  if (!res.ok) {
    // Database errors from private.fail('code') arrive as { message: 'code' }.
    let code: string | null = null;
    try {
      code = (JSON.parse(text) as { message?: string }).message ?? null;
    } catch {
      // not JSON
    }
    throw new RpcError(fn, res.status, code);
  }
  return (text ? JSON.parse(text) : null) as T;
}

/** As the service role (bypasses RLS; only for functions granted to service_role). */
export const serviceRpc = <T>(fn: string, args: Record<string, unknown>) =>
  call<T>(fn, args, SERVICE_KEY, SERVICE_KEY);

/** As the signed-in user who called the Edge Function (their JWT, RLS applies). */
export const userRpc = <T>(userJwt: string, fn: string, args: Record<string, unknown>) =>
  call<T>(fn, args, ANON_KEY, userJwt);
