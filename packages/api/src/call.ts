import type { BaariClient } from './client';
import type { Database } from './database.types';
import { toBaariError } from './errors';

type Fns = Database['public']['Functions'];

/** Calls a database function; its errors become BaariErrors with translatable codes. */
export async function call<T, F extends keyof Fns>(
  client: BaariClient,
  fn: F,
  args: Fns[F]['Args'],
): Promise<T> {
  let result;
  try {
    // The generated types know the arguments; results are JSON we describe in views.ts.
    result = await client.rpc(fn as never, args as never);
  } catch (e) {
    throw toBaariError(e);
  }
  if (result.error) throw toBaariError(result.error);
  return result.data as T;
}
