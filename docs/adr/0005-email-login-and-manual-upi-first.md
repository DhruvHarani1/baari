# 0005: Launch with email sign-in and manual UPI payments

- Status: Accepted (December 2026)

## Context

The plan (docs/PLAN.md) signs users in with a phone OTP and takes subscriptions through Razorpay. Both need paperwork
before the first clinic can use them: OTP SMS in India needs DLT registration (business documents, sender ID,
templates), and Razorpay needs KYC and, to issue GST invoices, GST registration. The founder wants to start with a few
local doctors now and add the paperwork once there is income.

## Decision

- **Sign-in by email code** (Supabase email OTP, 6 digits) until DLT is approved. The phone OTP path, the Send-SMS hook
  and the MSG91 sender stay in the code and are switched back on with `EXPO_PUBLIC_LOGIN_METHOD=phone`.
- **Staff invites by email** as well as by phone; invites match the user's confirmed sign-in email.
- **No SMS** (`EXPO_PUBLIC_SMS_ENABLED` unset): the walk-in form drops the phone field and shows a QR of the tracking
  link that the patient scans at the desk. Push notifications (app) and the live web page still work.
- **Manual UPI payments** (`platform_settings.payment_mode = 'manual'`): the owner pays the plan price to the founder's
  UPI ID (QR / `upi://pay` link), then submits the UPI reference (UTR). A platform admin checks the bank and confirms in
  `/admin`, which records a payment (no GST, no invoice number) and extends the plan from the end of the trial or of
  the current paid period. Razorpay code stays; switching `payment_mode` to `razorpay` brings it back.

## Consequences

- Clinics can start the same week, without GST, DLT or KYC.
- Email delivery needs a custom SMTP sender on the hosted projects (Supabase's built-in mailer is for testing only and
  cannot use the code template). A Gmail app password is enough for a pilot; move to a domain sender (Resend, Brevo…)
  once the domain exists.
- Patients without email are less common in India than patients without smartphones; walk-ins (no sign-in at all)
  cover them, and phone OTP returns after DLT.
- Payments are confirmed by hand, so a clinic waits a few hours; fine for tens of clinics, not for hundreds. Plan
  switches to Razorpay once GST registration exists (then a new ADR, or mark this one superseded).
- Payments recorded this way carry no GST: correct only while Baari is below the GST registration threshold.
