#!/usr/bin/env node
// Creates Baari's four Razorpay plans (Starter/Clinic × monthly/yearly) and prints the JSON to store
// as the RAZORPAY_PLANS Supabase secret. Run once per Razorpay account (test, then live):
//   RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... node scripts/razorpay-create-plans.mjs
// Prices mirror public.plans (supabase/migrations/20261206120200_*) and are charged with 18% GST.
const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = process.env;
if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
  console.error('Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  process.exit(1);
}
const GST = 1.18;
const PLANS = [
  { code: 'starter', name: 'Baari Starter', monthly: 49900, yearly: 499900 },
  { code: 'clinic', name: 'Baari Clinic', monthly: 99900, yearly: 999900 },
];
const auth = 'Basic ' + Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');

const out = {};
for (const plan of PLANS) {
  for (const interval of ['monthly', 'yearly']) {
    const res = await fetch('https://api.razorpay.com/v1/plans', {
      method: 'POST',
      headers: { authorization: auth, 'content-type': 'application/json' },
      body: JSON.stringify({
        period: interval,
        interval: 1,
        item: {
          name: `${plan.name} (${interval})`,
          amount: Math.round(plan[interval] * GST),
          currency: 'INR',
          description: `${plan.name}, billed ${interval}, incl. 18% GST`,
        },
        notes: { baari_plan: plan.code, interval },
      }),
    });
    if (!res.ok) {
      console.error(`Creating ${plan.code} ${interval} failed: HTTP ${res.status}`);
      process.exit(1);
    }
    out[`${plan.code}_${interval}`] = (await res.json()).id;
  }
}
console.log(JSON.stringify(out));
