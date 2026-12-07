# Deploying Baari

How Baari goes live. Claude runs most of this once the founder has connected the accounts listed in
[WHAT-I-NEED-FROM-YOU.md](../WHAT-I-NEED-FROM-YOU.md) (tokens are given through the secure form, never
pasted into chat). Steps marked **(founder)** need a person in a dashboard.

Environments: **baari-dev** (testing, Razorpay test mode) and **baari-prod** (real clinics). Same steps,
run once per project.

| Project    | Ref                    | URL                                        | Publishable key (public)                         |
| ---------- | ---------------------- | ------------------------------------------ | ------------------------------------------------ |
| baari-dev  | `cufkkgtxnjrxfslzopem` | `https://cufkkgtxnjrxfslzopem.supabase.co` | `sb_publishable_nlw4Dn-6mVbL-IBGzyHkNw__2Eiob3p` |
| baari-prod | `jvxeiooqnanjhcpkkscw` | `https://jvxeiooqnanjhcpkkscw.supabase.co` | `sb_publishable_71RMx9TqFN-8dfAAADFP6Q_ISyPayTG` |

Both are in Mumbai (`ap-south-1`) on the Free plan; steps 1–6 below are done for both (2026-12-06).
Free projects pause after a week without traffic: move baari-prod to Pro before the first clinic.

---

## 1. Supabase project (Mumbai)

1. Create the project with the Management API (`POST /v1/projects`, region `ap-south-1`, plan as
   agreed). Note the project ref.
2. Deploy database and functions:

   ```bash
   SUPABASE_ACCESS_TOKEN=… SUPABASE_YES=1 ./scripts/deploy-supabase.sh <ref>
   ```

   The database step runs `scripts/db-push-api.mjs`, which sends each new migration over HTTPS (Management
   API SQL endpoint) and records it in `supabase_migrations.schema_migrations`, so it needs no database
   password or open Postgres port, and `supabase db push` stays compatible. This applies `supabase/migrations/` only. `seed.sql` (demo logins) is never pushed, and neither is
   `supabase/config.jsonc` (it contains local test OTP numbers).

3. Auth settings (Management API `PATCH /v1/projects/<ref>/config/auth`). Launch mode is **email code**
   sign-in with phone OTP kept for later ([ADR 0005](../adr/0005-email-login-and-manual-upi-first.md)):
   - Email on (`external_email_enabled`), `mailer_otp_length` 6, `mailer_otp_exp` 600 (done 2026-12-07).
   - **Custom SMTP (founder, dashboard → Authentication → SMTP)**: Gmail app password to start. Supabase's
     built-in mailer sends 2 emails/hour to team members only and refuses template changes on Free.
   - After SMTP exists: subjects + contents of the `confirmation` and `magic_link` templates =
     `supabase/templates/otp-code.html` (it shows `{{ .Token }}`; new users get "confirmation", returning
     users "magic_link"), `rate_limit_email_sent` ≈ 100/hour, `smtp_max_frequency` 60.
   - Phone: on, SMS confirmations on, OTP length 6, expiry 300 s (used again after DLT).
   - `site_url` = the live web URL (now `https://baari-e5v.pages.dev`); additional redirect URLs: `baari://`.
   - **No** test OTP numbers in production. The dev project keeps the `+91 99999 000xx` test numbers
     (OTP `123456`, `sms_test_otp_valid_until` 2027-12-31) for testers and store reviewers.
   - App switches (public build variables, Cloudflare + EAS): unset = email sign-in and no SMS.
     `EXPO_PUBLIC_LOGIN_METHOD=phone` and `EXPO_PUBLIC_SMS_ENABLED=true` once MSG91 + DLT work.
4. Send-SMS hook: set in the same auth PATCH (`hook_send_sms_enabled`, `hook_send_sms_uri` =
   `https://<ref>.supabase.co/functions/v1/send-sms-hook`, `hook_send_sms_secrets` = a random
   `v1,whsec_…` that Claude generates and also stores as the `SEND_SMS_HOOK_SECRET` function secret).
   Until the MSG91 secrets exist the hook answers 500 "SMS is not configured", so only test numbers
   can sign in.
5. Edge Function secrets (Dashboard → Edge Functions → Secrets, or `supabase secrets set`):

   | Secret                                                   | Who sets it                  | Value                                                        |
   | -------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------ |
   | `APP_URL`                                                | Claude                       | `https://app.baari.in` (dev: the Pages preview URL)          |
   | `NOTIFY_CRON_SECRET`                                     | Claude (random, never shown) | 32 random bytes, also stored in Vault (step 6)               |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`                 | **(founder)**                | Razorpay → Settings → API keys                               |
   | `RAZORPAY_WEBHOOK_SECRET`                                | **(founder)**                | the secret typed when creating the webhook (section 4)       |
   | `RAZORPAY_PLANS`                                         | Claude                       | JSON printed by `scripts/razorpay-create-plans.mjs`          |
   | `MSG91_AUTH_KEY`                                         | **(founder)**                | MSG91 → API keys                                             |
   | `MSG91_OTP_TEMPLATE_ID`                                  | **(founder)**                | DLT-approved OTP template id                                 |
   | `MSG91_TEMPLATE_WALKIN_LINK`, `MSG91_TEMPLATE_YOUR_TURN` | **(founder)**                | DLT-approved template ids (texts in `packages/i18n` `sms.*`) |
   | `SEND_SMS_HOOK_SECRET`                                   | Claude (random, never shown) | `v1,whsec_…`, same value as the hook secret (step 4)         |
   | `EXPO_ACCESS_TOKEN` (optional)                           | **(founder)**                | only if "enhanced push security" is turned on in Expo        |

6. Notification worker schedule: Vault → add `project_url` and `notify_cron_secret`, then run
   [`supabase/cron/schedule-notify.sql`](../../supabase/cron/schedule-notify.sql) in the SQL editor.
   Check: `select * from cron.job_run_details order by start_time desc limit 5;`.
7. Make the founder a platform admin (after they sign in once):
   `update profiles set is_platform_admin = true where phone = '+91XXXXXXXXXX';`
8. Backups: Pro plan daily backups; turn on PITR when revenue allows (PLAN §8.5).

## 2. Web app (Cloudflare Pages)

Set up 2026-12-07. Pages project **`baari`** (`https://baari-e5v.pages.dev`), connected to GitHub
`DhruvHarani1/baari` through Cloudflare's Git integration: **every push to `main` deploys production**;
pushes to other branches build a preview (`https://<branch>.baari-e5v.pages.dev`).

1. Build settings (set via API): command `pnpm --filter @baari/app build:web`, output
   `apps/baari/dist`, build image v3, `NODE_VERSION=22`, `PNPM_VERSION` = root `packageManager`
   version (update both together).
2. Build variables (public values only; Pages → baari → Settings → Variables):

   | Variable                        | Production (`main`)           | Preview (other branches)      |
   | ------------------------------- | ----------------------------- | ----------------------------- |
   | `EXPO_PUBLIC_SUPABASE_URL`      | baari-prod URL                | baari-dev URL                 |
   | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | baari-prod publishable key    | baari-dev publishable key     |
   | `EXPO_PUBLIC_APP_URL`           | `https://baari-e5v.pages.dev` | `https://baari-e5v.pages.dev` |

   When `app.baari.in` is live, change `EXPO_PUBLIC_APP_URL`, the Supabase `APP_URL` secret and auth
   `site_url` to it (all three point at `baari-e5v.pages.dev` until then), then redeploy.

   `scripts/deploy-web.sh` (direct upload with wrangler) still works from a normal computer, but
   not from Claude's cloud sandbox, whose proxy replaces the upload token wrangler sends.

3. Custom domain: Pages → baari → Custom domains → `app.baari.in` (DNS record is created
   automatically when the zone is on Cloudflare).
4. Android App Links: host `https://app.baari.in/.well-known/assetlinks.json` with the Play signing
   certificate SHA-256 (Play Console → App integrity) so QR links open the app when installed.

## 3. Android app (EAS)

Set up 2026-12-07: Expo project `@dhruv111haranis-team/baari` (ID in `app.json` `extra.eas.projectId`),
Android signing keystore generated and held by EAS (Expo → Credentials). Builds pin Node and pnpm in
`eas.json` `build.base` (keep pnpm equal to the root `packageManager`).

1. Variables (`eas env:create … --visibility plaintext`, public values only): `EXPO_PUBLIC_SUPABASE_URL`,
   `EXPO_PUBLIC_SUPABASE_ANON_KEY` = **baari-dev** for `development` and `preview`, **baari-prod** for
   `production`; `EXPO_PUBLIC_APP_URL` = `https://baari-e5v.pages.dev` until the domain exists.
2. From `apps/baari` with `EXPO_TOKEN` set: `npx eas-cli build -p android --profile preview --non-interactive`.
3. Push: upload the Firebase service-account key for FCM v1 in Expo → Credentials **(founder)**.
4. Builds: `eas build -p android --profile preview` (APK for testers),
   `eas build -p android --profile production` (AAB for Play).
5. First Play upload is manual **(founder)**; later ones: `eas submit -p android --profile production`
   (internal track, draft).

## 4. Payments

Launch mode is **manual UPI** (`platform_settings.payment_mode = 'manual'`): the founder sets the UPI ID in
`/admin`, owners pay and submit the UTR, the founder confirms in `/admin`. To switch to Razorpay after GST
registration: do the steps below, then `update platform_settings set value = '"razorpay"' where key =
'payment_mode';` on that project.

### Razorpay

1. Test mode first. Claude runs `node scripts/razorpay-create-plans.mjs` and stores the printed JSON
   as `RAZORPAY_PLANS`.
2. Webhook **(founder)**: Razorpay → Settings → Webhooks → Add:
   URL `https://<ref>.supabase.co/functions/v1/razorpay-webhook`, a strong secret (also saved as
   `RAZORPAY_WEBHOOK_SECRET`), events `subscription.activated`, `subscription.charged`,
   `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`,
   `subscription.resumed`.
3. Test: subscribe from the app's Plan and billing screen with a test UPI/card; the clinic should show
   "Paid" within a minute and a payment with an invoice number should appear.
4. Live mode after KYC: repeat 1–3 with live keys on baari-prod.

## 5. After each deploy (smoke test, 10 minutes)

- Sign in with a real phone (OTP arrives), register a test clinic, approve it in `/admin`.
- Add a doctor and timing, open the queue, add a walk-in with your phone: the tracking SMS arrives.
- On a second phone open the clinic QR, book, tap "I've arrived", press NEXT on the desk: the patient
  gets the push / sees "your turn"; the TV display (`/display/<code>`) updates.
- `/admin` shows the tokens; notifications show as sent.

## Rollback

- Web: Cloudflare Pages → Deployments → pick the previous one → "Rollback".
- Functions: redeploy the previous git commit's function.
- Database: migrations are forward-only. Write a new migration that reverts; for data loss use
  backups / PITR.
