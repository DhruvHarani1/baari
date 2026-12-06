/** Indian mobile numbers. Stored in E.164 form: +91XXXXXXXXXX. */

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * Normalise user input ("098765 43210", "+91-98765-43210", "9876543210") to E.164.
 * Returns null if it is not a valid Indian mobile number.
 */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return INDIAN_MOBILE.test(digits) ? `+91${digits}` : null;
}

/** "+919876543210" → "+91 ••••••3210". Use wherever a phone is shown or logged. */
export function maskPhone(e164: string): string {
  const last4 = e164.slice(-4);
  return `${e164.startsWith('+91') ? '+91 ' : ''}••••••${last4}`;
}
