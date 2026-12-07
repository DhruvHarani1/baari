# What I need from you

**You:** create accounts, pay, sign legal/KYC forms, and hand me access tokens.
**Claude:** everything else: creating projects, configuring, deploying, building the apps, and testing.

**Status (7 December 2026):** the backend, the website and the Android build pipeline are **live**. What is left is
mostly paperwork that only you can do (business, SMS approval, payments, Play Store). Everything below is in the order
I suggest doing it.

| Piece                  | Where                                                                            | State                                        |
| ---------------------- | -------------------------------------------------------------------------------- | -------------------------------------------- |
| Database + backend     | Supabase `baari-prod` (real clinics) and `baari-dev` (testing), Mumbai           | ✅ live                                      |
| Website / web app      | <https://baari-e5v.pages.dev> (redeploys automatically on every merge to `main`) | ✅ live, waits for your domain               |
| Android app            | Expo project `@dhruv111haranis-team/baari`                                       | ✅ test builds work, Play Store needs Part 2 |
| Login by phone OTP     | Works with test numbers on dev                                                   | ⏳ real SMS needs MSG91 + DLT (step 2.3)     |
| Subscriptions (₹499 …) | Code ready                                                                       | ⏳ needs Razorpay (step 2.5)                 |
| Push notifications     | Code ready                                                                       | ⏳ needs Firebase (step 1.1)                 |

Test logins (dev / preview builds only): numbers `+91 99999 00001` … `00005` and `+91 99999 00009`, OTP `123456`.

---

## How to give me a token (read once)

1. **Never paste a token, key or password into the chat.** Chat history is stored.
2. When a token is ready, send me a message like **"Razorpay test keys ready"**. I then open a **secure form** in the
   Claude app. Paste the token there and press **Save**.
3. The token is stored in your Claude cloud environment, not in the chat or the code. **I never see the value.** When
   I call that service, the network proxy adds the token automatically, and only for that service's address.
4. You can delete a token any time: at the service's website (revoke), or in Claude: session title → cloud
   environment → Edit → Network secrets.

Some values are **public** (they end up inside the app anyway). Those you can paste in chat; they are marked 🟢.
Secrets are marked 🔒.

---

## Part 1: Quick things you can do today (about 15 minutes)

### 1.1 Firebase, for Android push notifications: 10 min

Without this, patients don't get the "your turn is coming" notification on Android (the website still works).

1. <https://console.firebase.google.com> → **Add project** → `baari` → Analytics off → Create.
2. **Project settings** (gear) → **Service accounts** → **Generate new private key** → a `.json` file downloads 🔒.
3. <https://expo.dev/accounts/dhruv111haranis-team/projects/baari> → **Credentials** → Android → `in.baari.app` →
   **FCM V1 service account key** → upload that file.
4. Delete the downloaded file from your computer, then tell me **"Firebase uploaded"**. I rebuild the app and test a
   notification.

### 1.2 Install the Android test app: 2 min

I send you a download link when each test build finishes (also listed at
<https://expo.dev/accounts/dhruv111haranis-team/projects/baari/builds>). Open it on an Android phone → install (allow
"install unknown apps" once). Sign in with a test number above. Tell me anything that looks wrong.

### 1.3 Old Bhu-Setu services: 3 min (if they still exist)

My Supabase token sees no old project, so it is in another account, or already gone.

- Supabase: old project → **Project Settings** → **General** → bottom → **Delete project**.
- Vercel: <https://vercel.com/dashboard> → old project → **Settings** → **Advanced** → **Delete Project**.

---

## Part 2: Paperwork. Start this week; approvals take days to weeks

Only you can do these: they need your identity, signatures or payments. Tell me when each one is done.

### 2.1 Business entity, GST, current bank account

Needed for GST invoices, Razorpay, SMS approval and a Play Store organisation account.

- Business: simplest is a sole proprietorship (Udyam registration, free, online). Later an LLP / Pvt Ltd for investors.
- GST: <https://www.gst.gov.in> → Services → Registration → New Registration (or via a CA, ~₹1,500).
- Current bank account in the business name (any bank).

**Give me:** nothing; just tell me "business done" (I add the GSTIN 🟢 to invoices, so paste it in chat when you have
it).

### 2.2 Domain: ~₹800–1,500 / year

You said you will buy it soon. Check `baari.in`, `baari.app`, `getbaari.in`, `baari.health`.

- **Easiest:** buy it inside Cloudflare (dash.cloudflare.com → **Domain Registration** → Register) if it sells that
  ending. Then it is already in the right account and I do everything else.
- Otherwise buy anywhere (GoDaddy, Namecheap…), then Cloudflare → **Add a site** → your domain → Free plan → copy the 2
  nameservers Cloudflare shows into your registrar's **Nameservers** setting.

**Give me:** the domain name 🟢 in chat. I then connect `app.<domain>`, switch every link (SMS, push, QR posters,
login) to it, set up Android app links, and point the landing page at the main domain. Your Cloudflare token already
has the right permissions.

### 2.3 SMS: MSG91 + DLT (real OTP SMS): 2–7 days for approval

Sending SMS in India without DLT registration is not allowed, so until this is done only the test numbers can log in.

1. Sign up at <https://msg91.com>.
2. Register on a DLT portal (Jio <https://trueconnect.jio.com> is free) as **Principal Entity** with your business
   documents.
3. Register sender ID **BAARII** (6 letters) and these 3 templates, word for word:
   - OTP: `{#var#} is your Baari OTP. Do not share it with anyone.`
   - Walk-in link (service-implicit): `Your token at {#var#} is {#var#}. Track it live: {#var#} - Baari`
   - Your turn (service-implicit): `Token {#var#} at {#var#}: it's your turn. Please go in. - Baari`
4. In MSG91, add the DLT entity ID and the 3 template IDs.

**Give me:** you add these yourself in Supabase (because the backend reads them while running, and I never see token
values). For **both** projects `baari-prod` and `baari-dev`: Supabase → project → **Edge Functions** → **Secrets** →
**Add new secret**:

| Name (exactly)               | Value                                    |
| ---------------------------- | ---------------------------------------- |
| `MSG91_AUTH_KEY` 🔒          | MSG91 → Settings → **Auth Key**          |
| `MSG91_OTP_TEMPLATE_ID`      | MSG91 template id for the OTP            |
| `MSG91_TEMPLATE_WALKIN_LINK` | MSG91 template id: walk-in tracking link |
| `MSG91_TEMPLATE_YOUR_TURN`   | MSG91 template id: "your turn"           |

Then tell me **"MSG91 added"**. I log in with a real number and test all three messages. The SMS sending hook is
already connected; I set its secret myself.

### 2.4 Google Play developer account: $25 once, ~1 week

<https://play.google.com/console/signup> → **Organisation** (needs a D-U-N-S number, free, ~1 week) or **Personal**
(faster, but new personal accounts must run a 14-day closed test with 12 testers before going public).

**Give me:** tell me "Play account ready". Then the first upload (Google requires it by hand, once, ~20 min): I give
you the `.aab` file, the store texts (already written: `docs/launch/play-store-listing.md`), screenshots and the
privacy answers; you create the app and upload to **Internal testing**. After that I publish updates myself, using a
Google service account (I send you the 8 clicks when we get there).

### 2.5 Razorpay (clinic subscriptions): KYC takes a few days

1. Sign up at <https://dashboard.razorpay.com/signup> and complete KYC with the business documents.
2. You can start with **Test Mode** right away, before KYC finishes: toggle **Test Mode** at the top →
   **Account & Settings** → **API Keys** → **Generate Test Key**.

**Give me:**

- Message **"Razorpay test keys ready"**: the secure form asks for a username (**Key Id**, `rzp_test_…`) and password
  (**Key Secret** 🔒). I create the ₹499 / ₹999 plans and test a payment end to end.
- In Supabase `baari-dev` → Edge Functions → Secrets add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` 🔒.
- Webhook: Razorpay → **Webhooks** → **Add New Webhook** → URL
  `https://cufkkgtxnjrxfslzopem.supabase.co/functions/v1/razorpay-webhook` (dev) → choose any long random text as the
  secret → tick events `subscription.activated`, `subscription.charged`, `subscription.pending`,
  `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.resumed` → also save that
  secret in Supabase as `RAZORPAY_WEBHOOK_SECRET` 🔒.
- After KYC: repeat with **live** keys on `baari-prod` (webhook URL
  `https://jvxeiooqnanjhcpkkscw.supabase.co/functions/v1/razorpay-webhook`).

### 2.6 WhatsApp Business (later, optional for launch)

For tracking links and "your turn" messages on WhatsApp instead of SMS.

1. <https://business.facebook.com> → create a Business account → **Business verification** (business documents).
2. Choose a WhatsApp provider (MSG91 WhatsApp is simplest, same account as SMS) and connect a phone number that is
   **not** used on normal WhatsApp.

**Give me:** tell me when verified; I write the message templates for you to submit.

### 2.7 Trademark "Baari" (optional, recommended)

Search and file at <https://ipindia.gov.in> (classes 9 and 44), or through a trademark agent.

---

## Part 3: Before the first paying clinic

| What                                        | Cost          | Why                                                                     |
| ------------------------------------------- | ------------- | ----------------------------------------------------------------------- |
| Supabase **Pro** for `baari-prod`           | ~$25 / month  | Free projects pause after a week without use; Pro adds daily backups    |
| SMS / WhatsApp credits                      | pay as you go | a few hundred ₹ to start                                                |
| Make yourself admin                         | free          | Log in once on the live site with your own number, then tell me         |
| Sentry + PostHog (crash reports, analytics) | free tiers    | Optional; tell me when you want them and I send the 2-minute signup     |
| Apple developer (iOS, later)                | $99 / year    | Only when we build the iOS app; iPhone users use the website until then |

To upgrade Supabase: <https://supabase.com/dashboard/org/ddnkotvazzpludjoqxim/billing> → add a card → **Pro**. Tell
me when done.

---

## What I do on my own (no action from you)

- Keep the database, backend and website updated (every merge to `main` redeploys the website).
- Build Android test versions and send you the install link; publish updates once Play is set up.
- Connect your domain and switch every link to it as soon as you tell me the name.
- Create Razorpay plans, test payments, invoices and webhooks once the keys exist.
- Test real SMS once MSG91 is added; test push once Firebase is uploaded.
- Play Store listing, privacy answers, screenshots, Hindi/English texts, onboarding guide, message templates.

## Progress checklist

**Done**

- [x] Supabase token: projects `baari-dev` and `baari-prod` live (2026-12-06)
- [x] Cloudflare token + Account ID: website live at <https://baari-e5v.pages.dev> (2026-12-07)
- [x] GitHub connected to Cloudflare; repository renamed to `baari` (2026-12-07)
- [x] Expo token: project `@dhruv111haranis-team/baari`, first Android test build (2026-12-07)

**Your next steps**

- [ ] 1.1 Firebase key uploaded to Expo (push notifications)
- [ ] 1.2 Test app installed and tried
- [ ] 1.3 Old Bhu-Setu Supabase / Vercel projects deleted (if any)
- [ ] 2.1 Business, GST, bank account
- [ ] 2.2 Domain bought → tell me the name
- [ ] 2.3 MSG91 + DLT approved → secrets added in Supabase
- [ ] 2.4 Google Play account
- [ ] 2.5 Razorpay test keys → later KYC + live keys
- [ ] 2.6 WhatsApp / Meta verified (optional)
- [ ] Part 3 Supabase Pro before the first paying clinic
