export interface BackendConfig {
  supabaseUrl: string;
  /** Public "anon" key. Safe in the app: Row-Level Security protects the data. Never the service key. */
  supabaseAnonKey: string;
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/**
 * Validate backend settings. Apps pass in their public env values
 * (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY).
 */
export function readBackendConfig(env: {
  url: string | undefined;
  anonKey: string | undefined;
}): BackendConfig {
  if (!env.url || !env.anonKey) {
    throw new ConfigError(
      'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local.',
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(env.url);
  } catch {
    throw new ConfigError(`EXPO_PUBLIC_SUPABASE_URL is not a valid URL: ${env.url}`);
  }
  const isLocal =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname.startsWith('10.0.2.');
  if (parsed.protocol !== 'https:' && !isLocal) {
    throw new ConfigError('EXPO_PUBLIC_SUPABASE_URL must use https outside local development.');
  }
  return { supabaseUrl: env.url.replace(/\/$/, ''), supabaseAnonKey: env.anonKey };
}
