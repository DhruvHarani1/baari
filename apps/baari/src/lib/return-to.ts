/**
 * Where to go after sign-in, e.g. the clinic page a patient opened from a QR code before logging in.
 * Kept in memory: the OTP flow never reloads the app. The target screen clears it once shown.
 */
let pending: string | null = null;

export function setReturnTo(path: string): void {
  if (path.startsWith('/') && !path.startsWith('//')) pending = path;
}

export function peekReturnTo(): string | null {
  return pending;
}

export function clearReturnTo(): void {
  pending = null;
}
