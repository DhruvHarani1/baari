# What I need from you

**You:** create accounts, pay, sign legal/KYC forms, and hand me access tokens.
**Claude:** everything else: creating projects, configuring, deploying, building the apps, and testing.

**Status (December 2026):** the app is built and tested locally (clinic mode, patient mode, TV display, billing,
admin panel). Going live now waits only on **Part 1** below; the exact deploy steps I will run are in
[runbooks/deploy.md](runbooks/deploy.md).

Until you give me access, I keep building and testing everything against a local database, so you never block the
work. Do the steps **in the order of the parts below**. Each step says how long it takes.

---

## How to give me a token (read once)

1. **Never paste a token, key or password into the chat.** Chat history is stored.
2. When a token is ready, send me a message like **"Supabase token ready"**. I then open a **secure form** in the
   Claude app. Paste the token there and press **Save**.
3. The token is stored in your Claude cloud environment, not in the chat or the code. **I never see the value.** When
   I call that service, the network proxy adds the token automatically, and only for that service's address.
4. You can delete a token any time: at the service's website (revoke), or in Claude: session title → cloud
   environment → Edit → Network secrets.

Some values are **public** (they end up inside the app anyway). Those you can paste in chat; they are marked 🟢 below.
Secrets are marked 🔒.

---

## Part 1: Do now (about 30 minutes in total)

### 1.1 Supabase (database, login, live updates): 5 min

What I do with it: create the projects (Mumbai region), apply the database, configure phone login, deploy backend
functions, set up backups and keys.

1. Go to <https://supabase.com/dashboard> → sign up (use "Continue with GitHub").
2. Create an **organization** named `Baari`, plan **Free**.
3. Click your avatar (top right) → **Account preferences** → **Access Tokens**
   (direct link: <https://supabase.com/dashboard/account/tokens>).
4. **Generate new token** → name `claude-baari` → if asked for an expiry, choose the longest offered → copy it
   (starts with `sbp_`) 🔒.
5. Message me: **"Supabase token ready"**, then paste it in the secure form.

Later (before launch) I will ask you to add a payment card in Supabase **Billing** to move production to the Pro plan
(~$25/month), which adds daily backups. The Free plan is enough until then.

### 1.2 Cloudflare (hosts the web app and your domain): 7 min

What I do with it: create the website hosting project, deploy every update, connect the domain, set DNS and
security settings.

1. Sign up at <https://dash.cloudflare.com/sign-up> (free plan).
2. Copy your **Account ID** 🟢: Cloudflare home → any domain or "Workers & Pages" page → right side, "Account ID".
   Paste it in chat.
3. Create the token: avatar (top right) → **My Profile** → **API Tokens** → **Create Token** → **Create Custom Token**
   (at the bottom) → **Get started**:
   - Token name: `claude-baari`
   - Permissions (use **+ Add more** for each line):
     - Account · **Cloudflare Pages** · Edit
     - Account · **Workers Scripts** · Edit
     - Account · **Account Settings** · Read
     - Zone · **Zone** · Edit
     - Zone · **DNS** · Edit
     - Zone · **Zone Settings** · Edit
   - Account Resources: Include · your account
   - Zone Resources: Include · All zones from an account · your account
   - **Continue to summary** → **Create Token** → copy it 🔒.
4. Message me: **"Cloudflare token ready"**.

### 1.3 Expo (builds the Android app, sends app updates): 3 min

What I do with it: create the app project, build Android test versions you can install, publish fixes over the air.

1. Sign up at <https://expo.dev/signup>.
2. Avatar → **Account settings** → **Access tokens** → **Create token** → name `claude-baari` → copy 🔒.
3. Tell me your Expo **username** 🟢 in chat, then message **"Expo token ready"**.

### 1.4 GitHub: 1 min

Rename the repository (I am not allowed to change repository settings):
repository page → **Settings** → **General** → Repository name: `baari` → **Rename**.

### 1.5 Remove the old Bhu-Setu services: 3 min

- Supabase: old project → **Project Settings** → **General** → bottom → **Delete project**.
  (If you give me the Supabase token first, tell me the old project's name and I can delete it for you.)
- Vercel: <https://vercel.com/dashboard> → old project → **Settings** → **Advanced** → **Delete Project**.

---

## Part 2: Paperwork. Start this week; it takes weeks to be approved

Only you can do these: they need your identity, signatures or payments.

| #   | Task                                          | Why                                                                     | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | --------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 | **Business entity**                           | Needed for GST, payments, SMS approval, Play Store organisation account | Simplest: sole proprietorship (Udyam registration, free, online). Later an LLP / Pvt Ltd for investors.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2.2 | **GST registration**                          | Clinics need GST invoices; mandatory to charge GST                      | <https://www.gst.gov.in> → Services → Registration → New Registration (or via a CA, ~₹1,500)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.3 | **Current bank account**                      | Payments from Razorpay                                                  | Any bank, in the business name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.4 | **Domain**                                    | `app.baari.in`, links in SMS                                            | Check `baari.in`, `baari.app`, `getbaari.in`, `baari.health`. Buy at Cloudflare (Domain Registration) if it sells that ending, otherwise any registrar (GoDaddy, Namecheap). Tell me the domain 🟢 and I connect it.                                                                                                                                                                                                                                                                                                                                                     |
| 2.5 | **SMS: MSG91 + DLT**                          | Real OTP SMS in India is illegal without DLT                            | 1) Sign up at <https://msg91.com>. 2) Register on a DLT portal (Jio <https://trueconnect.jio.com> is free; takes 2–7 days) as **Principal Entity** with your business documents. 3) Register sender ID **BAARII** (6 letters) and these templates: OTP `{#var#} is your Baari OTP. Do not share it with anyone.`; walk-in link (service-implicit) `Your token at {#var#} is {#var#}. Track it live: {#var#} - Baari`; your turn (service-implicit) `Token {#var#} at {#var#}: it's your turn. Please go in. - Baari`. 4) Add the DLT entity ID and template ID in MSG91. |
| 2.6 | **WhatsApp Business**                         | Tracking links and "your turn" messages to walk-in patients             | 1) <https://business.facebook.com> → create a Business account → **Business verification** (needs business documents). 2) Pick a WhatsApp provider (MSG91 WhatsApp, Gupshup or Interakt) and connect a phone number that is **not** used on normal WhatsApp. I will write the message templates for you to submit.                                                                                                                                                                                                                                                       |
| 2.7 | **Google Play developer account**             | Publishing the Android app                                              | <https://play.google.com/console/signup> → choose **Organisation** (needs a D-U-N-S number, free, ~1 week) or Personal → pay $25 once                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2.8 | **Razorpay account**                          | Clinic subscriptions (UPI Autopay, cards)                               | <https://dashboard.razorpay.com/signup> → complete KYC with the business documents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2.9 | **Trademark "Baari"** (optional, recommended) | Protect the name                                                        | Search and file at <https://ipindia.gov.in> (class 9 and 44), or through a trademark agent                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

Tell me when each one is approved.

---

## Part 3: When I ask (I will message you with the exact step)

### 3.1 Razorpay test keys (Phase 4, billing)

1. Razorpay dashboard → switch to **Test Mode** (toggle at the top).
2. **Account & Settings** → **API Keys** → **Generate Test Key**.
3. **Key Id** 🟢 (`rzp_test_…`): paste in chat. **Key Secret** 🔒: message **"Razorpay test keys ready"**; the form asks
   for a username (Key Id) and password (Key Secret).
4. I will give you a webhook URL; in Razorpay → **Webhooks** → **Add New Webhook**, paste the URL, tick the events I
   list, and set a webhook secret (any long random text), which you also enter in step 3.2.

### 3.2 Server secrets: paste into Supabase yourself (2 min each)

The backend needs some secrets while it runs (for example, to send SMS). I can't copy a token from the secure form
into Supabase, because I never see it. So you paste these directly:

Supabase → project **baari-prod** (and **baari-dev**) → **Edge Functions** → **Secrets** → **Add new secret**:

| Name (exactly)               | Value                                                                                                                | When                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `RAZORPAY_KEY_ID`            | Razorpay Key Id                                                                                                      | Phase 4              |
| `RAZORPAY_KEY_SECRET`        | Razorpay Key Secret                                                                                                  | Phase 4              |
| `RAZORPAY_WEBHOOK_SECRET`    | the webhook secret you chose                                                                                         | Phase 4              |
| `MSG91_AUTH_KEY`             | MSG91 → Settings → **Auth Key**                                                                                      | when DLT is approved |
| `MSG91_OTP_TEMPLATE_ID`      | MSG91 template id for the OTP                                                                                        | when DLT is approved |
| `MSG91_TEMPLATE_WALKIN_LINK` | MSG91 template id: walk-in tracking link                                                                             | when DLT is approved |
| `MSG91_TEMPLATE_YOUR_TURN`   | MSG91 template id: "your turn"                                                                                       | when DLT is approved |
| `SEND_SMS_HOOK_SECRET`       | Supabase → **Authentication** → **Hooks** → Send SMS: copy the secret it shows (I set up the hook and tell you when) | when DLT is approved |

WhatsApp messages come later, through the same MSG91 account, once Meta approves the templates.

Then tell me "added X". I check that it works without reading the value.

### 3.3 Firebase (Android push notifications): 10 min, Phase 3

1. <https://console.firebase.google.com> → **Add project** → `baari` → Analytics off → Create.
2. **Project settings** (gear) → **Service accounts** → **Generate new private key** → a `.json` file downloads 🔒.
3. <https://expo.dev> → project `baari` → **Credentials** → Android → **FCM V1 service account key** → upload that file.
4. Tell me "Firebase uploaded". Delete the downloaded file from your computer afterwards.

### 3.4 Google Play: first upload (Phase 5, about 20 min, once)

Google requires the **very first** upload of a new app to be done by hand. I will give you the `.aab` file and the
store texts, screenshots and privacy answers. You: Play Console → **Create app** → fill in what I give you → upload
the file to **Internal testing**. After that, I publish every update automatically. For that I need a Google
service account; I will send the 8 clicks when we get there.

### 3.5 Sentry and PostHog (crash reports, usage analytics): 5 min, any time

- <https://sentry.io> → create organisation → **Create project** → React Native → name `baari` → copy the **DSN** 🟢 →
  paste in chat.
- <https://posthog.com> → sign up (choose **EU** cloud) → copy the **Project API key** 🟢 (`phc_…`) → paste in chat.

### 3.6 Payments you will be asked for

| What                         | Cost                                     | When                           |
| ---------------------------- | ---------------------------------------- | ------------------------------ |
| Domain                       | ~₹800–1,500 / year                       | Part 2                         |
| Google Play                  | $25 once                                 | Part 2                         |
| Supabase Pro (production)    | ~$25 / month                             | before the first paying clinic |
| SMS / WhatsApp credits       | pay as you go (a few hundred ₹ to start) | when DLT / Meta are approved   |
| Apple developer (iOS, later) | $99 / year                               | only when we build the iOS app |

---

## What I will do on my own (no action from you)

- Create and configure Supabase projects (dev, prod), apply all database changes, phone login, live updates.
- Build every screen of the app (patient mode, clinic mode, TV display, admin panel) for Android and web.
- Deploy the web app to Cloudflare at `app.<your-domain>` and keep it updated.
- Build Android test versions (you install them from a link) and send over-the-air updates.
- Create Razorpay plans and handle subscriptions, invoices and webhooks.
- Write the Play Store listing, privacy answers, Hindi/English texts, message templates, and the clinic onboarding
  guide.
- Tests, security checks, backups and monitoring setup.

## Progress checklist

- [ ] 1.1 Supabase token
- [ ] 1.2 Cloudflare token + Account ID
- [ ] 1.3 Expo token + username
- [ ] 1.4 GitHub repository renamed to `baari`
- [ ] 1.5 Old Bhu-Setu Supabase and Vercel projects deleted
- [ ] 2.1–2.3 Business, GST, bank account
- [ ] 2.4 Domain bought
- [ ] 2.5 MSG91 + DLT approved
- [ ] 2.6 WhatsApp / Meta verified
- [ ] 2.7 Google Play account
- [ ] 2.8 Razorpay KYC
- [ ] 3.x As requested
