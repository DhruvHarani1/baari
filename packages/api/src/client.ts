import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import type { Database } from './database.types';
import type { BackendConfig } from './config';

export interface CreateBaariClientOptions {
  /**
   * Where the session is kept. Android: secure storage (Keystore); web: localStorage.
   * The app provides it so this package stays platform-neutral.
   */
  storage?: SupportedStorage;
  /** Web reads the session from the URL after magic links / OAuth; native does not. */
  detectSessionInUrl?: boolean;
}

export function createBaariClient(config: BackendConfig, options: CreateBaariClientOptions = {}) {
  return createClient<Database>(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      storage: options.storage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: options.detectSessionInUrl ?? false,
    },
  });
}

export type BaariClient = ReturnType<typeof createBaariClient>;
