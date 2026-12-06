import { describe, expect, it } from 'vitest';
import { render, type OutboxItem } from '../../../supabase/functions/_shared/render.ts';

const base: OutboxItem = {
  id: 'x',
  channel: 'push',
  template: 'n_away',
  phone: null,
  language: 'en',
  push_tokens: [],
  payload: { token_no: 20, ahead: 3, clinic_name: 'Sharma Clinic', public_code: 'K7P2QX9A' },
};

describe('notification worker rendering', () => {
  it('fills the threshold message', () => {
    expect(render(base, 'https://app.baari.in').body).toBe(
      'Token 20: 3 people ahead of you. Please start for the clinic.',
    );
  });

  it('uses the patient language and falls back to English', () => {
    expect(render({ ...base, language: 'hi' }, 'x').body).toContain('आपसे पहले 3 लोग');
    expect(render({ ...base, language: 'ta' }, 'x').body).toContain('3 people ahead');
  });

  it('builds the tracking link for walk-in SMS', () => {
    const sms = render(
      { ...base, channel: 'sms', template: 'walkin_link' },
      'https://app.baari.in/',
    );
    expect(sms.body).toContain('https://app.baari.in/t/K7P2QX9A');
    expect(sms.body).toContain('Sharma Clinic');
  });
});
