/**
 * UPI "pay" link (NPCI deep-link format) that any UPI app opens with the payee and amount filled in.
 * Also used as the QR code content.
 */
export function upiPayUrl(p: {
  vpa: string;
  payee: string;
  amountPaise: number;
  note: string;
}): string {
  const params = [
    ['pa', p.vpa],
    ['pn', p.payee],
    ['am', (p.amountPaise / 100).toFixed(2)],
    ['cu', 'INR'],
    ['tn', p.note.slice(0, 50)],
  ];
  // "@" stays literal: some UPI apps do not decode "%40" in the payee address.
  const enc = (v: string) => encodeURIComponent(v).replace(/%40/g, '@');
  return `upi://pay?${params.map(([k, v]) => `${k}=${enc(v ?? '')}`).join('&')}`;
}

/** What people type from their UPI app: spaces and dashes removed, upper-case (database rule). */
export function normalizeUpiReference(input: string): string | null {
  const value = input.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{6,35}$/.test(value) ? value : null;
}
