/**
 * Build-time switches (public values). Phone OTP and SMS in India need DLT registration (and GST
 * paperwork), so Baari starts with email sign-in and no SMS. Set EXPO_PUBLIC_LOGIN_METHOD=phone and
 * EXPO_PUBLIC_SMS_ENABLED=true once MSG91 + DLT are approved (docs/WHAT-I-NEED-FROM-YOU.md).
 */
export const LOGIN_METHOD: 'email' | 'phone' =
  process.env.EXPO_PUBLIC_LOGIN_METHOD === 'phone' ? 'phone' : 'email';

/** Walk-ins get the tracking link by SMS/WhatsApp only when messaging is set up. */
export const SMS_ENABLED = process.env.EXPO_PUBLIC_SMS_ENABLED === 'true';
