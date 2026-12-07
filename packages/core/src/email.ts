const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Trimmed, lower-case email, or null if it does not look like one (same rule as the database). */
export function normalizeEmail(input: string): string | null {
  const value = input.trim().toLowerCase();
  return value.length <= 254 && EMAIL_RE.test(value) ? value : null;
}

/** "dhruv@gmail.com" → "d•••@gmail.com", for screens that show where a code was sent. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '•••';
  return `${email.slice(0, 1)}•••${email.slice(at)}`;
}
