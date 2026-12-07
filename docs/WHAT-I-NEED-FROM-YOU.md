# What I need from you

**You:** create accounts, pay, sign forms, and hand me access tokens.
**Claude:** everything else: projects, configuration, deploys, app builds, testing.

**Status (8 December 2026):** Baari starts **small and paperwork-free**: people sign in with an **email code**, clinics
pay you by **UPI**, and you confirm payments in the admin page. Phone OTP, SMS and Razorpay (which need GST and DLT
paperwork) are built and switched off until you have income. Why: [ADR 0005](adr/0005-email-login-and-manual-upi-first.md).

| Piece                    | Where                                                                            | State                                  |
| ------------------------ | -------------------------------------------------------------------------------- | -------------------------------------- |
| Database + backend       | Supabase `baari-prod` (real clinics) and `baari-dev` (testing), Mumbai           | ✅ live                                |
| Website / web app        | <https://baari-e5v.pages.dev> (redeploys automatically on every merge to `main`) | ✅ live                                |
| Android app              | Expo project `@dhruv111haranis-team/baari`                                       | ✅ test builds (APK); Play Store later |
| Sign-in by email code    | Built and tested                                                                 | ⏳ needs your email sender (step 1.1)  |
| Payments by UPI          | Built and tested: QR + UPI ID, clinic submits the UTR, you confirm in `/admin`   | ⏳ needs your UPI ID (step 1.2)        |
| Push notifications       | Firebase key uploaded ✅                                                         | ✅ in the next Android build           |
| Walk-in tracking         | Patient scans a QR on the reception screen (no SMS needed)                       | ✅                                     |
| Phone OTP, SMS, Razorpay | Built, switched off                                                              | Later: after GST + DLT (Part 2)        |

---

## How to give me a token (read once)

1. **Never paste a token, key or password into the chat.** Chat history is stored.
2. When a token is ready, send me a message like **"Razorpay test keys ready"**. I then open a **secure form** in the
   Claude app. Paste the token there and press **Save**. I never see the value.
3. Some things (like the email password in step 1.1) go **directly into the Supabase dashboard** instead, because the
   backend needs them while it runs.

Public values (a UPI ID, a domain name, your email) are fine to type in chat. Secrets are marked 🔒.

---

## Part 1: To go live with your first doctors (about 20 minutes)

### 1.0 Merge my work into `main`: 1 min (do this first, and again whenever I say "ready to merge")

The live website only shows what is on `main`, and I am not allowed to push to `main` myself.

1. Open <https://github.com/DhruvHarani1/baari/compare/main...ccr-02cff68a-i60buz>.
2. **Create pull request** → **Create pull request** → **Merge pull request** → **Confirm merge**.

Cloudflare then redeploys <https://baari-e5v.pages.dev> in about 3 minutes. Every new branch push also gets its own
preview at <https://ccr-02cff68a-i60buz.baari-e5v.pages.dev> (uses the test database), so you can try new features
before merging.

### 1.1 Email sender for sign-in codes: 10 min

Supabase's built-in mailer only sends 2 emails an hour and only to you, so the sign-in codes need your own sender.
A Gmail account is enough for the first few hundred users a day.

1. **Gmail app password** 🔒: open <https://myaccount.google.com/security> → turn on **2-Step Verification** (if it is
   off) → then open <https://myaccount.google.com/apppasswords> → app name `Baari` → **Create** → copy the 16-letter
   password (shown once).
2. **Supabase**: <https://supabase.com/dashboard/project/jvxeiooqnanjhcpkkscw/auth/smtp> (project `baari-prod`) →
   **Enable custom SMTP** and fill in:

   | Field        | Value                      |
   | ------------ | -------------------------- |
   | Sender email | your Gmail address         |
   | Sender name  | `Baari`                    |
   | Host         | `smtp.gmail.com`           |
   | Port         | `465`                      |
   | Username     | your Gmail address         |
   | Password 🔒  | the 16-letter app password |

   → **Save**. Then the same for `baari-dev`:
   <https://supabase.com/dashboard/project/cufkkgtxnjrxfslzopem/auth/smtp>.

3. Message me **"SMTP done"**. I then switch the email to show the 6-digit code (Supabase allows this only once a
   custom sender exists), raise the email limit, and test a sign-in.

Later, once you own a domain, we move to a domain sender (`login@yourdomain`) so fewer codes land in spam.

### 1.2 Become admin and set your UPI ID: 5 min (after 1.1)

1. Open <https://baari-e5v.pages.dev> → sign in with **your** email → enter your name.
2. Message me **"signed in as <your email>"** 🟢. I make that account the Baari admin.
3. Open <https://baari-e5v.pages.dev/admin> → **UPI ID for payments** → your UPI ID (for example `name@okicici`, as
   shown in GPay / PhonePe) and the name clinics should see → **Save UPI ID**.

From then on clinics see a QR code with the exact amount on their **Plan and billing** screen.

**Confirming a payment (your routine):** when a clinic pays, it types the UPI reference (UTR). `/admin` shows it under
**UPI payments to confirm**. Check your bank/UPI app for that reference and amount → **Confirm payment** (the plan is
extended by a month or a year, after the trial) or **Reject** with a reason the clinic sees.

### 1.3 Install the Android test app: 2 min

Latest build (email sign-in, push notifications):
<https://expo.dev/artifacts/eas/Vp8BgsFS3-EMNU--blGKr36YtIXDU1PszidbvPOACnk.apk>. I send you a new link for each test
build. Open it on an Android phone → install (allow "install unknown
apps" once). Test builds use the **dev** database. Doctors can also just use the website on any phone or PC.

### 1.4 Old Bhu-Setu services: 3 min (if they still exist)

My Supabase token sees no old project, so it is in another account or already gone.

- Supabase: old project → **Project Settings** → **General** → bottom → **Delete project**.
- Vercel: <https://vercel.com/dashboard> → old project → **Settings** → **Advanced** → **Delete Project**.

---

## Part 2: Later, when income starts

None of this blocks the first clinics. Do it when paying clinics justify it; tell me as each one is done.

### 2.1 Business entity, GST, current bank account

Needed for GST invoices, Razorpay, SMS (DLT) and a Play Store organisation account.

- Business: simplest is a sole proprietorship (Udyam registration, free, online).
- GST: <https://www.gst.gov.in> → Services → Registration → New Registration (or via a CA, ~₹1,500). Until you are
  registered, do not add GST to prices (the app shows no GST in UPI mode).
- Current bank account in the business name.

**Give me:** the GSTIN 🟢 in chat, so invoices show it.

### 2.2 Domain: ~₹800–1,500 / year

Check `baari.in`, `baari.app`, `getbaari.in`, `baari.health`. Easiest: buy it in Cloudflare (dash.cloudflare.com →
**Domain Registration**). Otherwise buy anywhere and in Cloudflare → **Add a site** → copy the 2 nameservers into your
registrar.

**Give me:** the domain name 🟢. I connect `app.<domain>`, switch every link and QR, set up Android app links and a
domain email sender.

### 2.3 Razorpay (automatic subscriptions, GST invoices)

After 2.1. Sign up at <https://dashboard.razorpay.com/signup>, complete KYC. **Give me:** message **"Razorpay test
keys ready"** (secure form: Key Id + Key Secret 🔒). I create the plans, test, and switch payments from UPI to
Razorpay. Exact webhook and secret steps: [runbooks/deploy.md §4](runbooks/deploy.md).

### 2.4 SMS: MSG91 + DLT (phone OTP and SMS to walk-ins)

After 2.1 (2–7 days for approval).

1. Sign up at <https://msg91.com>.
2. Register on a DLT portal (Jio <https://trueconnect.jio.com> is free) as **Principal Entity** with your business
   documents.
3. Sender ID **BAARII** and these 3 templates, word for word:
   - OTP: `{#var#} is your Baari OTP. Do not share it with anyone.`
   - Walk-in link (service-implicit): `Your token at {#var#} is {#var#}. Track it live: {#var#} - Baari`
   - Your turn (service-implicit): `Token {#var#} at {#var#}: it's your turn. Please go in. - Baari`
4. In MSG91, add the DLT entity ID and the 3 template IDs.

**Give me:** add these yourself for both projects (Supabase → project → **Edge Functions** → **Secrets**):
`MSG91_AUTH_KEY` 🔒, `MSG91_OTP_TEMPLATE_ID`, `MSG91_TEMPLATE_WALKIN_LINK`, `MSG91_TEMPLATE_YOUR_TURN`. Then message
**"MSG91 added"**; I switch phone sign-in and SMS back on (email keeps working for existing users).

### 2.5 Google Play: $25 once

When you want the app in the Play Store (until then: website + test APK). <https://play.google.com/console/signup> →
**Organisation** (needs 2.1 and a free D-U-N-S number) or **Personal** (new personal accounts must run a 14-day closed
test with 12 testers first). Then I prepare the `.aab`, store texts (`docs/launch/play-store-listing.md`),
screenshots and privacy answers; you do the first upload once.

### 2.6 WhatsApp Business, trademark (optional)

- WhatsApp: <https://business.facebook.com> → Business verification → a provider (MSG91 WhatsApp is simplest). I
  write the message templates.
- Trademark "Baari": <https://ipindia.gov.in> (classes 9 and 44) or a trademark agent.

### 2.7 Supabase Pro: ~$25 / month

Free projects pause after a week without any use and have no daily backups. Upgrade `baari-prod` once clinics depend on
it daily: <https://supabase.com/dashboard/org/ddnkotvazzpludjoqxim/billing> → add a card → **Pro**.

---

## Hospital edition (built, keeps growing)

Baari is now a hospital management system as well as a token queue. Built and tested:

- **Home dashboard** with today's numbers (OPD, appointments, in-patients, beds, OT, lab, pharmacy alerts, money) and
  a 7-day chart.
- **Patients**: registration with a hospital number (UHID), search, allergies warning, full history, printable
  wallet-size **ID card** with a QR code.
- **Appointments**: book future visits by doctor and time (double booking refused), check-in, start the consultation.
- **Emergency / casualty**: one-step registration (name can be "Unknown"), red/yellow/green triage board, MLC flag,
  outcome (discharged, admitted, referred, LAMA, expired); "admitted" opens the bed admission.
- **Consultations**: notes, diagnosis, vitals, prescriptions, printable prescription; start one from a queue token.
- **Billing**: price list, bills with discount and GST, cash/UPI/card payments, refunds, printable receipts,
  **insurance / TPA claims** (pre-auth to settlement), collections report.
- **Pharmacy**: medicines, stock by batch and expiry, low-stock and expiry alerts, selling from prescriptions,
  **suppliers and purchase entries** (stock in from a supplier invoice, money owed to suppliers, "order low stock").
- **Laboratory**: test catalogue with normal ranges, orders, sample collection, results with High/Low flags,
  printable reports.
- **In-patients**: bed board, admission with advance, notes, vitals, bed transfer, charges, discharge with
  automatic room charges, printable discharge summary.
- **Operation theatre**: theatres, surgery schedule (clashes refused), start/complete with operative notes, printable
  OT note.
- **Reports**: collections, **hospital analytics** (footfall, new patients, admissions, average stay, bed occupancy,
  doctor-wise work, revenue by department, top lab tests, top diagnoses) with CSV download.
- **Staff**: roles (admin, doctor, nurse, receptionist, pharmacist, lab technician, accountant), **duty roster**
  (weekly shifts, copy last week), **activity log** of every important change.
- **Hospital setup**: wards and beds, price list, one-click starter data for demos.

Each person only sees what their role needs; doctors' notes and diagnoses are never shown to billing, pharmacy or
platform admins ([ADR 0006](adr/0006-hospital-edition-clinical-data.md)). A 10-minute demo script for pitching is in
[HOSPITAL-DEMO.md](HOSPITAL-DEMO.md).

**To try it:** open the preview link, sign in, go to **Hospital setup → Modules → Load starter data**, then register a
patient and follow the quick actions on Home.

**What I need from you for it:**

- Merge (1.0) when you want it on the main website. I then apply the database changes to production.
- Before a real hospital stores patient data: update the privacy policy and your agreement with them to say Baari
  stores health records for the hospital (India's DPDP Act). I can draft both; tell me the legal name you will use.
- Optional: a hospital name and logo for a nicer demo.

## What I do on my own (no action from you)

- Keep the database, backend and website updated (every merge to `main` redeploys the website).
- Build Android test versions and send you the install link.
- Set the email code template and limits as soon as SMTP exists; make you admin when you have signed in.
- Switch on Razorpay, phone OTP and SMS when the Part 2 steps are done.
- Store listing, privacy answers, screenshots, Hindi/English texts, onboarding guide, message templates.

## Progress checklist

**Done**

- [x] Supabase: `baari-dev` and `baari-prod` live (2026-12-06)
- [x] Cloudflare: website live at <https://baari-e5v.pages.dev> (2026-12-07)
- [x] GitHub connected to Cloudflare; repository renamed to `baari` (2026-12-07)
- [x] Expo: project created, first Android test build (2026-12-07)
- [x] Firebase key uploaded to Expo (2026-12-07)

**Now**

- [ ] 1.0 Merge `ccr-02cff68a-i60buz` into `main` (email sign-in + UPI are not live until then)
- [ ] 1.1 Gmail app password + SMTP in Supabase (prod and dev) → "SMTP done"
- [ ] 1.2 Sign in, become admin, set your UPI ID
- [ ] 1.3 New Android test app installed
- [ ] 1.4 Old Bhu-Setu projects deleted (if any)

**Later (when income starts)**

- [ ] 2.1 Business, GST, bank account
- [ ] 2.2 Domain
- [ ] 2.3 Razorpay
- [ ] 2.4 MSG91 + DLT
- [ ] 2.5 Google Play
- [ ] 2.6 WhatsApp / trademark (optional)
- [ ] 2.7 Supabase Pro
