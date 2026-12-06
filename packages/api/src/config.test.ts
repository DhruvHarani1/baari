import { describe, expect, it } from 'vitest';
import { ConfigError, readBackendConfig } from './config';

describe('readBackendConfig', () => {
  it('accepts an https project URL and trims the trailing slash', () => {
    expect(readBackendConfig({ url: 'https://abc.supabase.co/', anonKey: 'k' })).toEqual({
      supabaseUrl: 'https://abc.supabase.co',
      supabaseAnonKey: 'k',
    });
  });

  it('allows http for local development', () => {
    expect(readBackendConfig({ url: 'http://127.0.0.1:54321', anonKey: 'k' }).supabaseUrl).toBe(
      'http://127.0.0.1:54321',
    );
  });

  it('rejects missing values and plain http in production', () => {
    expect(() => readBackendConfig({ url: undefined, anonKey: 'k' })).toThrow(ConfigError);
    expect(() => readBackendConfig({ url: 'http://abc.supabase.co', anonKey: 'k' })).toThrow(
      /https/,
    );
    expect(() => readBackendConfig({ url: 'not a url', anonKey: 'k' })).toThrow(/valid URL/);
  });
});
