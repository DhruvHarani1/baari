/** "1,234.50", "₹ 1234" → paise; null when empty or not a valid amount (max 2 decimals). */
export function parseRupees(text: string): number | null {
  const clean = text.replace(/[,\s₹]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** Body-mass index from kg and cm, one decimal; null when either is missing. */
export function bmi(weightKg?: number | null, heightCm?: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** Bill line: quantity × rate, rounded to paise, plus GST at taxRate %. */
export function lineTotal(quantity: number, unitPaise: number, taxRate = 0) {
  const amount = Math.round(quantity * unitPaise);
  const tax = Math.round((amount * taxRate) / 100);
  return { amount, tax, total: amount + tax };
}
