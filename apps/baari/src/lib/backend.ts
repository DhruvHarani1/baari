import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  baariApi,
  ConfigError,
  createBaariClient,
  readBackendConfig,
  type BaariClient,
} from '@baari/api';

/**
 * Android: the session is kept in the Keystore-backed SecureStore. SecureStore values are small, so the
 * session is split into chunks. Web: browser storage (Supabase default).
 */
const CHUNK_SIZE = 1800;
const secureChunkedStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = Number(await SecureStore.getItemAsync(`${key}.n`));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    return parts.some((p) => p === null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    await secureChunkedStorage.removeItem(key);
    const chunks = value.match(new RegExp(`[\\s\\S]{1,${CHUNK_SIZE}}`, 'g')) ?? [''];
    await Promise.all(chunks.map((c, i) => SecureStore.setItemAsync(`${key}.${i}`, c)));
    await SecureStore.setItemAsync(`${key}.n`, String(chunks.length));
  },
  async removeItem(key: string): Promise<void> {
    const count = Number(await SecureStore.getItemAsync(`${key}.n`));
    await Promise.all(
      Array.from({ length: count || 0 }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)),
    );
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

function init(): { client: BaariClient | null; configError: string | null } {
  try {
    const config = readBackendConfig({
      // Must be written out in full: Expo inlines EXPO_PUBLIC_* values at build time.
      url: process.env.EXPO_PUBLIC_SUPABASE_URL,
      anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    });
    const client = createBaariClient(config, {
      storage: Platform.OS === 'web' ? undefined : secureChunkedStorage,
    });
    return { client, configError: null };
  } catch (e) {
    return { client: null, configError: e instanceof ConfigError ? e.message : String(e) };
  }
}

const initialised = init();

/** Set when the app was built without backend settings; the root layout shows it instead of crashing. */
export const configError = initialised.configError;

export const supabase = initialised.client as BaariClient;
export const api = baariApi(supabase);
