# Baari: Product, System Design & Build Plan

> **Baari** (बारी) is Hindi for "turn". Every patient in a waiting room is asking one question: _"Meri baari kab aayegi?"_ ("When is my turn?"). The name answers it, it is short, it works in Hindi and English, and it is easy to remember.
>
> Tagline: **"Ghar baithe apni baari dekho."** (Watch your turn from home.)

Status: **Plan v2: decisions agreed** (see [§15 Decisions](#15-decisions)). **Phases 0–5 built; live since December 2026 in launch mode (email-code sign-in, manual UPI payments: [ADR 0005](adr/0005-email-login-and-manual-upi-first.md))** (core backend, clinic mode, patient mode, notifications, billing, admin, TV display, reports, deploy scripts, launch documents). What the founder still does is in `docs/WHAT-I-NEED-FROM-YOU.md`; steps in `docs/runbooks/deploy.md`. Still to do after launch: Web Push for browsers (today: in-page alerts while the token page is open), privacy policy legal review, pilot with real clinics.

**Platforms:** **Web + Android** from day one, both for patients and for clinics. Doctors and receptionists who do not want to install anything just open the website; iPhone users use the web version until an iOS app ships (the same codebase builds for iOS later).

---

## Table of contents

1. [The problem and the product in one page](#1-the-problem-and-the-product-in-one-page)
2. [Who uses it (personas)](#2-who-uses-it-personas)
3. [Feature research](#3-feature-research)
4. [MVP scope: what we build first](#4-mvp-scope-what-we-build-first)
5. [Core flows](#5-core-flows)
6. [App design (Web + Android)](#6-app-design-web--android)
7. [Tech stack and why](#7-tech-stack-and-why)
8. [System design](#8-system-design)
9. [Database design](#9-database-design)
10. [Security, privacy and compliance](#10-security-privacy-and-compliance)
11. [Scalability and maintainability](#11-scalability-and-maintainability)
12. [Business model, pricing and costs](#12-business-model-pricing-and-costs)
13. [Roadmap and milestones](#13-roadmap-and-milestones)
14. [Risks and how we handle them](#14-risks-and-how-we-handle-them)
15. [Decisions](#15-decisions)

---

## 1. The problem and the product in one page

**Problem.** In Indian clinics and OPDs, patients sit for 1 to 3 hours with no idea where they stand. They crowd the reception desk asking "how long?", the receptionist is interrupted constantly, elderly and sick patients sit in crowded rooms, and the doctor's clinic feels chaotic.

**Product.** A live digital token queue.

- The **patient** books a token from home (or gets one at the desk), sees **"Now serving: 15 · Your token: 20 · 5 people ahead · about 35 min"** live, and gets a notification when they are 5, 3 and 1 away, and when it is their turn. They leave home at the right time.
- The **receptionist** has one big **NEXT** button. Pressing it updates every patient's screen instantly and sends notifications.
- The **doctor / clinic owner** gets a calm clinic, fewer no-shows, a waiting-room TV display, and simple daily reports, for about ₹500 a month.

**Why clinics will pay.** It saves the receptionist's time, reduces crowding, looks modern to patients, and (later) brings new patients through the app. ₹500/month is less than one consultation fee per week.

**The most important design rule.** _Many patients will never install an app._ So every patient feature must also work through a **web link sent by SMS/WhatsApp**: open the link, see your live position, with no install and no login. The Android app is for repeat users and better notifications; it must not be a barrier.

---

## 2. Who uses it (personas)

| Persona                  | Who                                                             | What they need                                                                         | Device                                          |
| ------------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **Patient**              | Anyone visiting the clinic, often booking for a parent or child | Book a token, see live position, get reminded in time                                  | Android phone (sometimes a basic phone, so SMS) |
| **Receptionist (staff)** | Front desk person                                               | Add walk-ins in seconds, press NEXT, skip/recall no-shows, see who has arrived         | Android phone/tablet, or the desk PC (web)      |
| **Doctor**               | Consulting doctor                                               | See queue length, call next from their own phone, take a break, see reports            | Android phone                                   |
| **Clinic owner / admin** | Often the doctor themself; in hospitals, an admin               | Register clinic, add doctors and staff, set timings and token limits, pay subscription | Phone or web                                    |
| **Platform admin (you)** | Baari team                                                      | Approve clinics, manage plans and payments, support, see platform health               | Web admin panel                                 |

---

## 3. Feature research

What existing queue products do (general-purpose queue apps such as Waitwhile, Qminder and Qless, and Indian doctor-booking apps such as Practo and Eka Care), and what Indian clinics actually need, grouped by priority. **P0 = MVP, P1 = soon after launch, P2 = later.**

### 3.1 Patient side

| Feature                                                                               | Priority             | Notes                                                                                              |
| ------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------- |
| Phone number + OTP login                                                              | P0                   | No passwords. Indian users expect OTP.                                                             |
| Search/find clinic (by name, by QR code, by shared link)                              | P0                   | QR poster at the clinic desk is the main entry point at first. Public search across clinics is P1. |
| Clinic page: doctor, address, map, timings, today's status (open / on break / closed) | P0                   |                                                                                                    |
| Book a token for a session (e.g. "Today evening, 5–9 pm")                             | P0                   | Respect clinic limits: max tokens, booking window opens at X.                                      |
| Book for a family member (dependents)                                                 | P0                   | Very common: children booking for parents.                                                         |
| **Live queue screen**: now serving, my token, people ahead, estimated time            | P0                   | Updates in real time.                                                                              |
| Push notifications at N-away thresholds (default 5, 3, 1) and "your turn"             | P0                   | Patient can change thresholds.                                                                     |
| **No-app web tracking link** (`baari.in/t/AB12CD`) sent by SMS/WhatsApp               | P0                   | Works for walk-ins and people without the app.                                                     |
| "I've arrived" check-in (tap, or scan desk QR)                                        | P0                   | Lets the receptionist know who is actually present.                                                |
| Cancel token                                                                          | P0                   | Frees the slot, improves wait estimate.                                                            |
| My tokens / visit history                                                             | P1                   |                                                                                                    |
| "Running late" / "skip me, I'll come later"                                           | P1                   | Moves the patient back a few places instead of a no-show.                                          |
| Hindi + English (later Marathi, Gujarati, Tamil, Telugu, Bengali…)                    | P0 for Hindi/English | Language is a big adoption factor.                                                                 |
| Large-text / elderly-friendly mode                                                    | P1                   |                                                                                                    |
| Favourite clinics                                                                     | P1                   |                                                                                                    |
| Advance booking for future days                                                       | P1                   | Many clinics only want same-day; make it a clinic setting.                                         |
| Ratings / feedback after visit                                                        | P2                   | Careful: doctors may not want public ratings. Private feedback first.                              |
| Pay consultation fee in app (UPI)                                                     | P2                   | Adds complexity and payment-aggregator rules. Later.                                               |
| Prescriptions / reports upload                                                        | P2                   | Out of scope; health records bring heavy compliance. Avoid for now.                                |

### 3.2 Staff (receptionist) side

| Feature                                                              | Priority | Notes                                                                      |
| -------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------- |
| Staff login (invited by clinic owner, phone OTP)                     | P0       | Seat count limited by plan.                                                |
| Today's queue view: waiting, arrived, current, done, skipped         | P0       |                                                                            |
| **Big NEXT button**                                                  | P0       | Calls next _arrived_ patient (configurable: strict order vs arrived-only). |
| Add walk-in token in under 10 seconds (name + phone, phone optional) | P0       | Sends the tracking link by SMS/WhatsApp if phone is given.                 |
| Skip / mark no-show / recall a skipped patient                       | P0       |                                                                            |
| Mark patient arrived                                                 | P0       | For people who did not check in themselves.                                |
| Pause queue ("Doctor on break, back at 6:30") / resume               | P0       | Patients see the message; estimates pause.                                 |
| Priority / emergency token (insert at front)                         | P0       | Marked visibly; logged for audit.                                          |
| Undo last NEXT (accidental press)                                    | P0       | Very important in real use.                                                |
| Close bookings for today / set max tokens on the fly                 | P0       |                                                                            |
| Multiple doctors in one clinic, switch between queues                | P1       |                                                                            |
| Print token slip (Bluetooth thermal printer)                         | P2       | Some clinics will ask for it.                                              |
| Works on a slow network; queues the action and retries               | P0       | Clinics often have poor connectivity.                                      |

### 3.3 Doctor side

| Feature                                                      | Priority | Notes                                                    |
| ------------------------------------------------------------ | -------- | -------------------------------------------------------- |
| Same app as staff, with doctor role                          | P0       | One "Baari for Clinics" app for doctor, staff and owner. |
| Call next from own phone (if they prefer)                    | P0       |                                                          |
| Start / end session, take break                              | P0       |                                                          |
| Today summary: seen, waiting, average consult time, no-shows | P0       |                                                          |
| Weekly / monthly reports                                     | P1       |                                                          |
| Notes per patient                                            | P2       | Avoid in MVP (medical records = compliance).             |

### 3.4 Clinic owner / admin side

| Feature                                                                                                                                           | Priority | Notes                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------- |
| Register clinic: name, type (clinic / hospital / diagnostic lab), address, map pin, photos, contact                                               | P0       |                                                            |
| Add doctors: name, speciality, qualification, medical registration number                                                                         | P0       | Registration number is used for verification.              |
| Weekly schedule per doctor with multiple sessions (morning/evening)                                                                               | P0       |                                                            |
| Holidays / leave (auto-close bookings, notify booked patients)                                                                                    | P0       |                                                            |
| Token settings: max per session, booking window, avg consult minutes (seed), allow remote booking or walk-in only, strict vs arrived-only calling | P0       |                                                            |
| Invite / remove staff (within plan seat limit)                                                                                                    | P0       |                                                            |
| Subscription: choose plan, pay by UPI Autopay / card, invoices with GST                                                                           | P0       |                                                            |
| **Waiting-room TV display** (open a URL on any smart TV / old laptop): big "Now serving 15", next few tokens, optional voice announcement         | P1       | Very visible, clinics love it, and it is free advertising. |
| Printable QR poster ("Scan to join the queue")                                                                                                    | P0       | Main growth driver.                                        |
| Multiple branches under one organisation                                                                                                          | P1       |                                                            |
| Branding (logo, colours on TV display)                                                                                                            | P2       | Higher plans.                                              |

### 3.5 Platform admin (you)

| Feature                                                                 | Priority |
| ----------------------------------------------------------------------- | -------- |
| Clinic verification queue (approve / reject, check registration number) | P0       |
| Clinic list, plan, payment status, usage                                | P0       |
| Manual plan override (free months, discounts, offline payment)          | P0       |
| Support view: look up a clinic's queue to help them                     | P0       |
| Platform metrics: active clinics, tokens/day, notifications sent, churn | P1       |
| Broadcast announcements to clinics                                      | P2       |

### 3.6 What makes Baari better than "just a token machine"

1. **Live position from home** (the core).
2. **Smart wait estimate** that learns each doctor's real consult time (rolling average), not a fixed number.
3. **Arrival check-in**, so NEXT never calls someone who is still at home.
4. **No-app link** for walk-ins: zero friction.
5. **Hindi-first, elderly-friendly** design.
6. **Fair pricing** for small clinics.

---

## 4. MVP scope: what we build first

The MVP is everything marked **P0** above, for **single-location clinics with one or more doctors**. Concretely:

- **One Baari app** that runs on **Android** and in the **browser** (`app.baari.in`, installable as a PWA on any phone, including iPhone), with a **patient mode** and a **clinic mode** (doctor, receptionist, owner).
- **No-login tracking page** `/t/{code}` for walk-ins and people who don't want an account.
- **Waiting-room TV display** and **admin panel** as web-only sections of the same app.
- Push notifications (FCM on Android, Web Push in browsers), SMS/WhatsApp for walk-in links and OTP.
- Subscription billing with Razorpay.

**Not in MVP:** native iOS app (iPhone users use the web app until then; the same code builds for iOS later), payments for consultations, medical records, ratings, multi-branch organisations, thermal printers, public clinic search across the city (clinic discovery is via QR/link first).

**Success criteria for the MVP pilot:** 5–10 real clinics using it daily for 4 weeks; receptionist reports fewer "when is my turn?" questions; at least 30% of patients use the live tracking (app or link); fewer than 1 serious bug per clinic per week.

---

## 5. Core flows

### 5.1 Clinic onboarding

```
Owner downloads "Baari for Clinics" → OTP login → "Register clinic"
  → clinic details + map pin → add doctor(s) + registration no. → schedule + token settings
  → choose plan (30-day free trial, no card needed)
  → status: PENDING_VERIFICATION (can use with walk-ins; hidden from public booking)
Baari admin verifies (registration no. check, phone call) → status: ACTIVE
  → owner downloads QR poster → invites staff by phone number
```

### 5.2 Patient books from home

```
Scan clinic QR / open shared link / open app → clinic page
  → choose doctor + session → choose self or family member → Confirm
  → server atomically assigns next token number (e.g. #20)
  → "Your token: 20 · Now serving: 12 · 8 ahead · ~55 min"
  → notifications at 5, 3, 1 away + "It's your turn"
  → at clinic: tap "I've arrived" (or scan desk QR) → receptionist sees ✓
```

### 5.3 Walk-in at the desk

```
Receptionist taps "+ Walk-in" → name (+ phone optional) → token #21 printed on screen
  → if phone given: SMS/WhatsApp "Your token is 21. Track live: baari.in/t/K7P2QX"
  → walk-ins are marked arrived automatically
```

### 5.4 NEXT button (the heart of the system)

```
Receptionist taps NEXT
  → server (one atomic transaction):
       - current token → DONE (records consult duration)
       - next eligible token (lowest number, status ARRIVED, by calling mode) → CALLED
       - queue.current_token updated, queue.version++
       - notification jobs written for patients now exactly at thresholds (5/3/1 away) and the called patient
  → realtime broadcast to everyone watching this queue: {current: 16, version: 42, paused: false}
  → each patient screen recomputes "people ahead" locally → UI updates in < 1 second
  → notification worker sends push (and SMS/WhatsApp fallback only for "your turn" if configured)
```

**"People ahead" is computed correctly, not just `my_token - current_token`.** Cancelled, skipped and done tokens are not counted. The server returns `ahead_count` and the client refreshes it on every broadcast.

### 5.5 Skip, recall, undo, pause

- **Skip / no-show:** token → SKIPPED. Patient is notified "You missed your turn, please contact reception". Receptionist can **Recall**, which puts them next.
- **Undo NEXT:** within 60 seconds, reverts the last transition (from the event log).
- **Pause:** queue paused with a message; patients see "Doctor on break, back at 6:30"; estimates stop counting down.

### 5.6 Wait-time estimate

```
estimate = people_ahead × avg_consult_minutes(doctor)
avg_consult_minutes = exponentially weighted moving average of recent real consult durations
                      (seeded from the clinic's setting, clamped to sane bounds, ignores outliers)
shown as a range: "about 30–40 min", never as an exact promise
```

---

## 6. App design (Web + Android)

### 6.1 One app, two modes, one codebase

**Decision: one app called "Baari", built once, shipped to Android and the web (and iOS later).**

| Where                             | Who uses it                                                                                                    | How                                                      |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Android** (Play Store: "Baari") | Patients, and doctors/staff who prefer an app                                                                  | Native app, best notifications                           |
| **Web** (`app.baari.in`)          | Doctors and receptionists on desk PCs or phones without installing; iPhone users; anyone opening a shared link | Responsive web app, installable to the home screen (PWA) |
| **iOS** (later)                   | iPhone users                                                                                                   | Same code, built for iOS when we are ready               |

**Modes inside the app (role switch):**

- **Patient mode** is the default for everyone.
- **Clinic mode** appears only for people who are a doctor, receptionist or owner at a clinic. They switch with one tap ("Switch to clinic"). A doctor can also book a token at another doctor as a patient.
- **TV display** and **Admin panel** are web-only sections, not shown in the Android app.

**Why one app and not two (long-term reasoning):**

1. One Play Store listing, one website, one login, one brand to market.
2. Doctors and receptionists are also patients elsewhere; one account works everywhere.
3. Half the release, testing and store-review work.
4. **Split stays cheap:** patient and clinic screens live in separate, cleanly separated folders (`(patient)` and `(clinic)` route groups) and share only `packages/`. If we ever need a separate "Baari for Clinics" store app (for example, for hospital IT rules), it is a build configuration change, not a rewrite.

**Web vs Android differences we handle:**

| Topic         | Android                                  | Web                                                                                                                                                          |
| ------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Notifications | FCM push, reliable                       | Web Push (Chrome/Android/desktop; iPhone only after "Add to Home Screen", iOS 16.4+). If push isn't available, we fall back to WhatsApp/SMS for "your turn". |
| QR scanning   | Camera in app                            | Camera in browser, or the phone's own camera opening the link                                                                                                |
| Screen size   | Phone layout                             | Responsive: phone layout on mobile, two-column desk layout for receptionists on a PC (queue list + NEXT panel), full-screen TV layout                        |
| Updates       | Over-the-air (Expo Updates) + Play Store | Instant on every deploy                                                                                                                                      |

### 6.2 Design principles

- **One big number.** The patient's main screen is about one thing: how many people are ahead of me.
- **Glanceable from a distance** for the receptionist: large NEXT button, high contrast, works with one thumb.
- **Hindi/English toggle on first screen**, all strings translatable from day one.
- **Accessible:** minimum 16sp text, large touch targets (48dp+), works with large system font, colour is never the only signal.
- **Calm medical palette:** teal/blue primary, white background, green = your turn / arrived, amber = getting close, red only for errors.
- **Works on cheap phones:** small app size, fast cold start, no heavy animations, tolerant of 2G/3G.

### 6.3 Patient mode screens

1. **Language + phone OTP**
2. **Home:** active tokens on top (live card), "Scan clinic QR" button, favourite clinics
3. **Clinic page:** doctors, today's sessions with status (Open · 12 waiting / Full / Closed), address + map, call clinic
4. **Book token:** pick session, pick person (me / add family member), confirm
5. **Live token screen** (the main screen):

```
┌──────────────────────────────┐
│  Dr. Sharma Clinic           │
│  Dr. A. Sharma · Evening OPD │
│                              │
│       NOW SERVING            │
│          ┌────┐              │
│          │ 15 │              │
│          └────┘              │
│   Your token     People ahead│
│      20               4      │
│                              │
│   ⏱  About 25–35 min         │
│   ━━━━━━━━━━━━━━━○───── 80%  │
│                              │
│  [ I've arrived ✓ ]          │
│  Notify me at: 5 · 3 · 1     │
│  Cancel token                │
└──────────────────────────────┘
```

6. **My visits** (history), **Family members**, **Settings** (language, notifications, logout, delete account)

### 6.4 Clinic mode screens

1. **OTP login → choose clinic** (a user may work at more than one)
2. **Queue (receptionist home):**

```
┌──────────────────────────────┐
│ Dr. Sharma · Evening ▾  ⏸ ⋮  │
│ Now: 15        Waiting: 9    │
│ ┌──────────────────────────┐ │
│ │          NEXT ▶          │ │
│ │       (calls #16)        │ │
│ └──────────────────────────┘ │
│  [+ Walk-in]   [↶ Undo]      │
│ ─────────────────────────── │
│ 16 Ramesh K.   ✓ arrived  ⋮  │
│ 17 Sunita D.   ✓ arrived  ⋮  │
│ 18 Aarav (child) · at home ⋮ │
│ 19 Walk-in · Mohan ✓      ⋮  │
│ ...                          │
│ Skipped: 14 Priya  [Recall]  │
└──────────────────────────────┘
```

3. **Add walk-in** (bottom sheet: name, phone, priority toggle)
4. **Token actions** (⋮): mark arrived, skip, move to front (priority), cancel, call
5. **Doctor home:** same queue with "Call next", "Start/End session", "Break", today's stats
6. **Owner settings:** clinic profile, doctors, schedules, holidays, token rules, staff, subscription, QR poster, TV display link
7. **Reports:** daily/weekly patients, average wait, average consult time, no-show rate

### 6.5 Waiting-room TV display (web)

Full-screen web page: huge "Now serving 15", "Next: 16, 17, 18", clinic logo, optional chime + voice ("Token number sixteen, please come in", Hindi/English via the browser's speech synthesis). Opened with a secret display link, no login needed. Web only.

### 6.6 Design deliverables before coding the UI

- Design tokens (colours, type scale, spacing) in code, shared by both apps.
- Clickable prototype of the 5 most important screens (patient live screen, book flow, receptionist queue, walk-in, owner setup), shown to 3 receptionists and 5 patients before building.

---

## 7. Tech stack and why

Goal: **cheapest to run at the start, fast to build alone or with a small team, and nothing that blocks growth.** Every choice below has a free tier and a clear path to scale.

| Layer                          | Choice                                                                                                                                       | Why                                                                                                                                                                                                                                                                                                                                                                                                | Cost at start                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| App (Android + Web, iOS later) | **React Native with Expo + Expo Router (TypeScript)**, one universal codebase                                                                | **One codebase for Android, web and iOS**, which is the most maintainable choice for a small team. File-based routing works the same on all platforms; web gets real URLs (`/t/{code}`, `/c/{clinic}`), static rendering for fast first load, and a responsive desk layout. Over-the-air updates fix Android bugs without Play Store review. Largest ecosystem and hiring pool (React/TypeScript). | Free                                   |
| Web hosting                    | **Cloudflare Pages** (or Vercel)                                                                                                             | Static web build served from India edge locations; free and fast.                                                                                                                                                                                                                                                                                                                                  | Free tier                              |
| Marketing site                 | Static pages in the same web app (`baari.in`) at first                                                                                       | Nothing extra to maintain.                                                                                                                                                                                                                                                                                                                                                                         | Free                                   |
| Database                       | **PostgreSQL via Supabase**                                                                                                                  | Real relational DB (queues and tokens need transactions and constraints), plus built-in Auth, Realtime, Row-Level Security, storage, cron and edge functions in one product. Fewer services = less to maintain. It is standard Postgres, so we can move off Supabase later without rewriting.                                                                                                      | Free tier → Pro (~$25/month) at launch |
| Auth                           | **Supabase Auth with phone OTP**, SMS sent through an Indian provider (MSG91 or similar) via Supabase's SMS hook                             | Indian SMS needs DLT registration; Indian providers are cheapest and handle DLT.                                                                                                                                                                                                                                                                                                                   | Per-SMS cost only                      |
| Realtime                       | **Supabase Realtime** (broadcast channel per queue)                                                                                          | Live updates without running our own WebSocket server.                                                                                                                                                                                                                                                                                                                                             | Included                               |
| Business logic                 | **Postgres functions (RPC)** for queue operations + **Supabase Edge Functions** (TypeScript) for side effects (notifications, payments, SMS) | Queue operations must be atomic; doing them inside the DB with row locks is the simplest correct approach.                                                                                                                                                                                                                                                                                         | Included                               |
| Push notifications             | **FCM** on Android (via Expo Notifications) + **Web Push** (VAPID) in browsers                                                               | Free, standard.                                                                                                                                                                                                                                                                                                                                                                                    | Free                                   |
| SMS / WhatsApp                 | **MSG91** (SMS + OTP) and **WhatsApp Business API** via a provider (e.g. Gupshup, Interakt, or MSG91's own)                                  | Walk-in links and "your turn" fallback. WhatsApp has far better open rates in India.                                                                                                                                                                                                                                                                                                               | Pay per message                        |
| Payments / subscriptions       | **Razorpay Subscriptions** (UPI Autopay, cards)                                                                                              | Best Indian recurring billing support, GST invoices.                                                                                                                                                                                                                                                                                                                                               | ~2% per transaction                    |
| Maps                           | **Google Maps** (Places autocomplete for clinic address) or OpenStreetMap                                                                    | Address entry and "open in maps".                                                                                                                                                                                                                                                                                                                                                                  | Free tier                              |
| Error tracking                 | **Sentry**                                                                                                                                   | Crash reports from apps and backend.                                                                                                                                                                                                                                                                                                                                                               | Free tier                              |
| Product analytics              | **PostHog**                                                                                                                                  | Funnels, retention, feature usage.                                                                                                                                                                                                                                                                                                                                                                 | Free tier                              |
| Uptime                         | **Better Stack** or UptimeRobot                                                                                                              | Alert if the API/web is down.                                                                                                                                                                                                                                                                                                                                                                      | Free tier                              |
| CI/CD                          | **GitHub Actions** + **Expo EAS Build/Submit**                                                                                               | Automated tests, builds and Play Store releases.                                                                                                                                                                                                                                                                                                                                                   | Free tier                              |
| Repo structure                 | **Monorepo (pnpm workspaces + Turborepo)**                                                                                                   | Share types, UI and logic across apps.                                                                                                                                                                                                                                                                                                                                                             | Free                                   |

**Alternatives I considered and rejected for now:**

- _Flutter:_ excellent on Android/iOS, but **Flutter Web is weaker** (heavy first load, poor for shareable links and slow phones), and web is a first-class platform for us. Also Dart for apps vs TypeScript for backend means less code sharing.
- _Separate Next.js website + separate Android app:_ the best web performance, but every screen is built twice. One Expo codebase is far cheaper to maintain; if the public tracking page ever needs to be lighter, we can serve that single page separately later.
- _Firebase (Firestore) as the database:_ great realtime, but queues need transactions, joins and reporting; Firestore pricing per read can surprise you when hundreds of patients watch a queue. Postgres is the safer core.
- _Own Node.js server on AWS from day one:_ more control, but more DevOps work and cost before we have customers. The design below keeps a clean path to add one later.

---

## 8. System design

### 8.1 High-level architecture

```
          ┌────────────────────────────────────────────────────────────────┐
          │  Baari app — one Expo codebase                                 │
          │  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
          │  │ Android app  │  │ Web app (PWA)    │  │ iOS app (later)  │  │
          │  └──────────────┘  └──────────────────┘  └──────────────────┘  │
          │  modes: patient · clinic · tracking link · TV display · admin  │
          └───────────────────────────────┬────────────────────────────────┘
                                          │ HTTPS (JWT) + WebSocket
                              ┌───────────┘
                              ▼
   ┌───────────────────────────────────────────────────────────────────────┐
   │                            SUPABASE                                   │
   │  ┌──────────┐  ┌──────────────────────────┐  ┌──────────────────────┐ │
   │  │  Auth    │  │  PostgreSQL               │  │  Realtime            │ │
   │  │ phone OTP│  │  tables + RLS policies    │──▶  broadcast channel   │ │
   │  └──────────┘  │  RPC: book_token,         │  │  queue:{id}          │ │
   │                │  call_next, skip, undo…   │  └──────────────────────┘ │
   │                │  notification_outbox      │                           │
   │                └───────────┬───────────────┘                           │
   │                            │ trigger / pg_cron                         │
   │                ┌───────────▼───────────────┐                           │
   │                │  Edge Functions           │                           │
   │                │  - notification worker    │──▶ FCM + Web Push         │
   │                │  - sms/whatsapp sender    │──▶ MSG91 / WhatsApp API   │
   │                │  - razorpay webhook       │◀── Razorpay               │
   │                │  - daily jobs (stats,     │                           │
   │                │    cleanup, open queues)  │                           │
   │                └───────────────────────────┘                           │
   └───────────────────────────────────────────────────────────────────────┘
        Observability: Sentry (errors) · PostHog (analytics) · uptime monitor
```

### 8.2 Key design decisions

1. **Queue state changes only through database functions.** Clients never `UPDATE tokens` directly. Every action (`book_token`, `call_next`, `skip_token`, `recall_token`, `undo_last`, `pause_queue`, `add_walkin`) is one Postgres function that checks permissions, locks the queue row (`SELECT … FOR UPDATE`), changes state, writes an event, and enqueues notifications, all in **one transaction**. This makes double-taps, two receptionists pressing NEXT together, and race conditions on token numbers impossible.
2. **Idempotency and optimistic concurrency.** `call_next(queue_id, expected_version)` fails cleanly if someone else already advanced the queue; the UI just refreshes. Every mutating call carries a client-generated `request_id` so retries on bad networks never double-apply.
3. **Broadcast small state, not rows.** After each change we broadcast `{queue_id, current_token_no, version, status, paused_message}` to channel `queue:{id}`. Each client already knows its own token and asks for `ahead_count` only when needed. This keeps realtime traffic tiny even with hundreds of watchers.
4. **Outbox pattern for notifications.** The transaction writes rows into `notification_outbox`; a worker (Edge Function triggered by a database webhook, with a pg_cron sweep every minute as a safety net) sends them and marks them sent/failed with retries. Notifications are never lost if a provider is down, and never sent for a transaction that rolled back.
5. **Only notify the people who need it.** On NEXT, we notify only tokens that have just reached a threshold (exactly 5, 3, 1 away, or called), not every waiting patient. Everyone else just sees their screen update.
6. **Daily queues are created on demand.** A queue row exists per _doctor × session × date_, created lazily on first booking or by a pg_cron job before the session opens. Token numbers restart each session.
7. **Event log for everything.** `token_events` records every state change with who did it. Gives us undo, audit, analytics (consult times, no-show rates), and debugging.
8. **Public tracking without login.** Each token has a random, unguessable `public_code` (8+ chars). The tracking page reads a minimal, privacy-safe view (clinic name, doctor, token number, now-serving, ahead count; no patient names). Codes expire after the session.

### 8.3 Token state machine

```
                      ┌──────────── cancel ─────────────┐
                      │                                  ▼
  BOOKED ──arrive──▶ ARRIVED ──next──▶ CALLED ──next──▶ DONE
     │                  │  ▲             │
     │                  │  └──recall─────┤
     │                  └──skip──▶ SKIPPED ──recall──▶ ARRIVED (front of line)
     └──(session ends)──▶ NO_SHOW            CANCELLED
```

Walk-ins start at `ARRIVED`. Calling mode is a clinic setting: **strict order** (call the next number even if not arrived; not-arrived gets skipped) or **arrived-only** (call the lowest-numbered arrived patient).

### 8.4 API surface (RPC functions and endpoints)

| Function                                                                 | Who                        | Purpose                                                                              |
| ------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------ |
| `book_token(session_id, date, patient_profile_id, request_id)`           | patient                    | Atomically assigns next number, enforces limits and one-active-token-per-person rule |
| `cancel_token(token_id)`                                                 | patient, staff             |                                                                                      |
| `check_in(token_id \| desk_qr_code)`                                     | patient                    | Marks arrived                                                                        |
| `add_walkin(queue_id, name, phone?, priority?, request_id)`              | staff                      | Creates arrived token, optionally sends link                                         |
| `call_next(queue_id, expected_version, request_id)`                      | staff, doctor              | The NEXT button                                                                      |
| `skip_token`, `recall_token`, `mark_arrived`, `prioritize_token`         | staff                      | Queue management                                                                     |
| `undo_last(queue_id)`                                                    | staff                      | Reverts last transition within 60 s                                                  |
| `pause_queue(queue_id, message, until?)`, `resume_queue`                 | staff, doctor              | Breaks                                                                               |
| `get_queue_snapshot(queue_id)`                                           | staff                      | Full list for the receptionist screen                                                |
| `get_my_token_status(token_id)` / `get_public_token_status(public_code)` | patient / anyone with link | Position, ahead count, estimate                                                      |
| Edge: `POST /razorpay/webhook`                                           | Razorpay                   | Subscription activated / charged / halted                                            |
| Edge: `POST /notify/dispatch`                                            | DB webhook                 | Sends outbox notifications                                                           |

### 8.5 Reliability details

- **Bad network at the clinic:** the clinic app retries mutations with the same `request_id`; shows a clear "offline, retrying" banner; NEXT is never applied twice.
- **Realtime disconnects:** on reconnect, clients fetch a fresh snapshot (version number tells them if they missed updates). The live screen also polls every 30–60 s as a fallback.
- **Notification failures:** retried with backoff; "your turn" falls back to SMS/WhatsApp if push fails and the clinic's plan includes it.
- **Backups:** Supabase daily backups (Pro), plus point-in-time recovery when revenue justifies it; weekly logical dump to separate storage.

---

## 9. Database design

PostgreSQL. All IDs are `uuid`. All tables have `created_at`, `updated_at`. Times stored in UTC (`timestamptz`); clinic `timezone` default `Asia/Kolkata`. Soft-delete (`deleted_at`) on business entities.

### 9.1 Entity overview

```
auth.users (Supabase) ──1:1── profiles
profiles ──1:N── patient_people (self + family members)
profiles ──N:M── organizations  via memberships (role: owner | doctor | receptionist)

organizations ──1:N── clinics (branches; MVP = 1 per org)
clinics ──1:N── doctors ──1:N── doctor_sessions (weekly schedule)
doctors ──1:N── schedule_exceptions (leave/holiday)
doctor_sessions ──1:N── queues (one per date) ──1:N── tokens ──1:N── token_events
tokens ──N:1── patient_people

organizations ──1:1── subscriptions ──N:1── plans ;  subscriptions ──1:N── payments
profiles ──1:N── devices (push tokens)
notification_outbox, notification_preferences, display_screens, audit_logs
```

### 9.2 Tables

**Identity**

| Table            | Key columns                                                                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`       | `id` (= auth user id), `phone` (unique), `full_name`, `preferred_language` (`en`/`hi`/…), `is_platform_admin` (bool), `deleted_at`                       |
| `patient_people` | `id`, `owner_profile_id` → profiles, `full_name`, `relation` (`self`/`parent`/`child`/`spouse`/`other`), `year_of_birth` (optional), `gender` (optional) |
| `devices`        | `id`, `profile_id`, `app` (`patient`/`clinic`), `platform`, `push_token` (unique), `last_seen_at`                                                        |

**Organisation and clinic**

| Table           | Key columns                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `organizations` | `id`, `name`, `type` (`clinic`/`hospital`/`lab`), `status` (`pending_verification`/`active`/`suspended`), `gstin` (optional), `billing_email`                                                                                        |
| `clinics`       | `id`, `organization_id`, `name`, `address_line`, `city`, `state`, `pincode`, `lat`, `lng`, `phone`, `timezone`, `slug` (for links), `desk_qr_code` (random), `settings` (jsonb, validated)                                           |
| `memberships`   | `id`, `organization_id`, `profile_id`, `role` (`owner`/`doctor`/`receptionist`), `clinic_ids` (scope; null = all), `status` (`invited`/`active`/`removed`); unique (`organization_id`,`profile_id`)                                  |
| `invites`       | `id`, `organization_id`, `phone`, `role`, `invited_by`, `expires_at`, `accepted_at`                                                                                                                                                  |
| `doctors`       | `id`, `clinic_id`, `profile_id` (nullable: a doctor may not log in), `display_name`, `speciality`, `qualification`, `registration_number`, `registration_council`, `verified_at`, `avg_consult_minutes` (EWMA, numeric), `is_active` |

**Scheduling and queues**

| Table                 | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `doctor_sessions`     | `id`, `doctor_id`, `weekday` (0–6), `name` ("Morning OPD"), `start_time`, `end_time`, `max_tokens`, `booking_opens_minutes_before`, `allow_remote_booking` (bool), `calling_mode` (`strict`/`arrived_only`), `is_active`                                                                                                                                                                                                                                                                                                              |
| `schedule_exceptions` | `id`, `doctor_id`, `date`, `session_id` (null = whole day), `type` (`closed`/`custom_hours`), `start_time`, `end_time`, `note`                                                                                                                                                                                                                                                                                                                                                                                                        |
| `queues`              | `id`, `doctor_session_id`, `doctor_id`, `clinic_id`, `date`; unique (`doctor_session_id`,`date`); `status` (`scheduled`/`open`/`paused`/`closed`), `paused_message`, `last_token_no` (int), `current_token_id`, `current_token_no`, `version` (bigint), `bookings_closed` (bool), `opened_at`, `closed_at`                                                                                                                                                                                                                            |
| `tokens`              | `id`, `queue_id`, `token_no` (int); unique (`queue_id`,`token_no`); `patient_person_id` (nullable for anonymous walk-ins), `booked_by_profile_id`, `walkin_name`, `walkin_phone` (encrypted/masked), `source` (`app`/`web`/`walkin`), `status` (`booked`/`arrived`/`called`/`done`/`skipped`/`cancelled`/`no_show`), `is_priority`, `sort_key` (numeric, for priority/recall ordering), `public_code` (unique), `arrived_at`, `called_at`, `done_at`, `notify_thresholds` (int[] default {5,3,1}), `request_id` (unique, idempotency) |
| `token_events`        | `id`, `token_id`, `queue_id`, `type` (`booked`/`arrived`/`called`/`done`/`skipped`/`recalled`/`cancelled`/`prioritized`/`undo`), `from_status`, `to_status`, `actor_profile_id`, `actor_role`, `metadata` (jsonb), `created_at`                                                                                                                                                                                                                                                                                                       |

Important constraints and indexes:

- Partial unique index: one active token per `patient_person_id` per `queue_id` (where status in `booked`,`arrived`,`called`).
- Index `tokens (queue_id, status, sort_key)` for "next eligible" and "ahead count".
- Index `queues (clinic_id, date)`, `token_events (queue_id, created_at)`.

**Notifications**

| Table                      | Key columns                                                                                                                                                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `notification_outbox`      | `id`, `profile_id` (nullable), `phone` (for SMS/WhatsApp), `channel` (`push`/`sms`/`whatsapp`), `template` (`n_away`/`your_turn`/`skipped`/`walkin_link`/`session_cancelled`), `payload` (jsonb), `dedupe_key` (unique, e.g. `token:{id}:away:3`), `status` (`pending`/`sent`/`failed`), `attempts`, `next_attempt_at`, `sent_at`, `error` |
| `notification_preferences` | `profile_id`, `default_thresholds` int[], `push_enabled`, `whatsapp_enabled`, `quiet_hours`                                                                                                                                                                                                                                                |

**Billing**

| Table           | Key columns                                                                                                                                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plans`         | `id`, `code` (`starter`/`clinic`/`hospital`), `name`, `price_paise_monthly`, `price_paise_yearly`, `max_doctors`, `max_staff`, `included_messages`, `features` (jsonb), `is_active`                                                           |
| `subscriptions` | `id`, `organization_id` (unique), `plan_id`, `status` (`trialing`/`active`/`past_due`/`halted`/`cancelled`), `trial_ends_at`, `current_period_start`, `current_period_end`, `razorpay_subscription_id`, `override_until` (manual free months) |
| `payments`      | `id`, `subscription_id`, `razorpay_payment_id` (unique), `amount_paise`, `gst_paise`, `status`, `invoice_number`, `invoice_url`, `paid_at`                                                                                                    |
| `message_usage` | `organization_id`, `month`, `sms_count`, `whatsapp_count` (for quota/billing)                                                                                                                                                                 |

**Platform**

| Table                | Key columns                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `display_screens`    | `id`, `clinic_id`, `secret_code`, `doctor_ids`, `voice_enabled`, `language`, `last_seen_at`                                                                                          |
| `audit_logs`         | `id`, `actor_profile_id`, `organization_id`, `action`, `entity`, `entity_id`, `before` (jsonb), `after` (jsonb), `ip`, `created_at` (for settings, staff, billing and admin actions) |
| `daily_doctor_stats` | `doctor_id`, `date`, `tokens_total`, `seen`, `no_shows`, `cancelled`, `avg_wait_minutes`, `avg_consult_minutes` (filled nightly by pg_cron)                                          |

### 9.3 Money and numbers

Store money as integer **paise**, never floats. Store counts and token numbers as integers. Never compute "people ahead" as `my_no - current_no`; always count eligible tokens with a lower `sort_key`.

### 9.4 Data retention

- `tokens` and `token_events` with patient links: keep 12 months for clinic reports, then anonymise (drop patient link, name, phone; keep counts and timings).
- `notification_outbox`: delete after 30 days.
- Public tracking codes: invalid after the session closes.

---

## 10. Security, privacy and compliance

### 10.1 Authentication and authorisation

- **Phone OTP only** (no passwords to leak). Short-lived JWT access tokens with refresh tokens stored in the device's secure storage (Android Keystore via `expo-secure-store`).
- **Row-Level Security on every table**, deny by default. Examples:
  - A patient can read only their own `profiles`, `patient_people`, and `tokens` they booked.
  - Staff can read tokens only for queues in clinics where they have an active membership.
  - Only `owner` can manage staff, schedules, and billing; only `doctor`/`receptionist`/`owner` can call queue functions; the functions re-check role inside.
- **Queue mutations only via `SECURITY DEFINER` functions** that check `auth.uid()` membership first. Direct `INSERT/UPDATE` on `tokens` and `queues` is denied to clients.
- **Seat limits enforced in the database** (trigger on `memberships` checks the plan), not just in the UI.
- **Admin panel** restricted to `is_platform_admin`, with 2-factor login and IP allow-listing if possible.

### 10.2 Abuse prevention

- One active token per person per queue; maximum active tokens per phone per day (e.g. 3, covers family bookings).
- Rate limits on OTP requests (per phone and per IP) and on booking.
- Clinic can enable "remote booking only after arriving within X km" or "remote booking off", if fake bookings become an issue.
- Clinics are verified (medical registration number + phone call) before appearing publicly.
- Later: Play Integrity API to block scripted bookings.

### 10.3 Privacy (India's DPDP Act, 2023)

- **Collect the minimum.** Name, phone, optional year of birth. **No symptoms, diagnosis or medical records** in MVP. A token says _who visits whom and when_; that is still sensitive, so we treat it carefully.
- Clear **consent screen** and **privacy policy** at signup, in Hindi and English; purpose stated ("to manage your clinic queue and notify you").
- **Delete my account** in-app (also required by Google Play) → profile and people deleted, tokens anonymised.
- Clinics are data fiduciaries for their patient lists; Baari acts as processor. **Terms of Service + Data Processing terms** for clinics.
- Public tracking page shows **no patient names**. Receptionist screen shows first name + initial by default.
- Phone numbers masked in UI and logs; never logged in plain text in error reports.
- Data hosted in a region we choose (Supabase has a Mumbai region, `ap-south-1`); keep data in India.
- If we ever store health records or link with ABHA/ABDM, that is a separate compliance project.

### 10.4 Infrastructure security

- HTTPS everywhere; database encrypted at rest (Supabase default).
- Secrets (Supabase service key, Razorpay keys, SMS keys) only in server-side environment variables / Edge Function secrets, **never in the app**.
- Razorpay webhook signature verified; idempotent processing by `razorpay_payment_id`.
- Dependency scanning (Dependabot), secret scanning on GitHub, SAST in CI.
- Separate **dev / staging / production** Supabase projects.
- Least-privilege access for team members; audit log for admin actions.

### 10.5 Store and regulatory checklist

- Google Play: health apps declaration, data safety form, account deletion URL, privacy policy URL.
- SMS: **DLT registration** (entity + sender ID + templates) with an Indian telecom operator portal, required before any commercial SMS in India.
- WhatsApp: Meta Business verification + approved message templates.
- Business: company/LLP or proprietorship, GST registration (needed for B2B invoices), Razorpay KYC.

---

## 11. Scalability and maintainability

### 11.1 How much load is this really?

| Scale         | Clinics | Tokens/day | Peak concurrent watchers | Comfortable on                                                                 |
| ------------- | ------- | ---------- | ------------------------ | ------------------------------------------------------------------------------ |
| Pilot         | 10      | ~800       | ~100                     | Supabase free/Pro                                                              |
| Year 1 target | 300     | ~25,000    | ~3,000                   | Supabase Pro + small compute add-on                                            |
| Growth        | 5,000   | ~400,000   | ~50,000                  | Larger Supabase compute, read replica, or move realtime to a dedicated service |

Tokens are tiny rows; even 400k/day is modest for Postgres. The real scaling pressure is **concurrent realtime connections** and **notification volume**, which is why:

- Realtime payloads are tiny and per-queue (§8.2 point 3).
- Apps in the background do **not** hold a realtime connection; they rely on push.
- Notifications go only to threshold-crossing tokens (§8.2 point 5).
- The tracking web page uses realtime when visible and polling when hidden.

### 11.2 Escape hatches (if we outgrow Supabase)

Because the core is **plain Postgres + SQL functions + TypeScript functions**, we can, without rewriting the apps:

1. Move Postgres to AWS RDS / any managed Postgres.
2. Move Edge Functions to a Node.js service (same TypeScript code).
3. Replace Supabase Realtime with a dedicated WebSocket service or Ably/Pusher.
   The apps talk to a thin **shared API client package**, so swapping a backend piece changes one package.

### 11.3 Code organisation (monorepo)

```
baari/
├─ apps/
│  └─ baari/              # Expo Router app → Android + Web (+ iOS later)
│     └─ app/
│        ├─ (auth)/       # OTP login, language
│        ├─ (patient)/    # patient mode
│        ├─ (clinic)/     # clinic mode: doctor, receptionist, owner
│        ├─ t/[code]      # public tracking page (no login)
│        ├─ display/      # TV display (web only)
│        └─ admin/        # platform admin (web only)
├─ packages/
│  ├─ ui/                 # shared components + design tokens
│  ├─ api/                # typed API client (RPC wrappers, realtime helpers)
│  ├─ core/               # domain logic: wait estimates, formatting, validation (zod)
│  ├─ i18n/               # translations (en, hi, …)
│  └─ config/             # eslint, tsconfig, prettier
├─ supabase/
│  ├─ migrations/         # SQL migrations (schema, RLS, functions) — the source of truth
│  ├─ functions/          # Edge Functions (notify, sms, razorpay-webhook, jobs)
│  ├─ seed.sql
│  └─ tests/              # pgTAP tests for RLS + queue functions
├─ docs/                  # this plan, ADRs, runbooks
└─ .github/workflows/     # CI: lint, typecheck, test, build, deploy
```

### 11.4 Engineering practices

- **TypeScript strict mode**; DB types generated from the schema (`supabase gen types`), so a schema change breaks the build where it matters.
- **Migrations only** for any DB change; never edit production by hand.
- **Tests that matter most:** pgTAP tests for every queue function and RLS policy (race conditions, permissions); unit tests for wait estimates; a few end-to-end tests (book → next → notification) with Playwright/Maestro.
- **CI on every PR:** lint, typecheck, unit + DB tests, build. **CD:** merge to `main` → staging; tagged release → production + EAS build.
- **Feature flags** (PostHog) to roll out risky features to a few clinics first.
- **Architecture Decision Records** (`docs/adr/`) for big choices, so future team members know why.
- **Over-the-air updates** (Expo EAS Update) for JS fixes; native releases through Play Store tracks (internal → closed → production).

---

## 12. Business model, pricing and costs

### 12.1 Pricing proposal (to validate with doctors)

| Plan           | Price                      | Includes                                                                                              |
| -------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Free trial** | 30 days                    | Everything in Clinic plan                                                                             |
| **Starter**    | ₹499/month (₹4,999/year)   | 1 doctor, 2 staff logins, unlimited tokens, push notifications, QR poster, 100 SMS/WhatsApp per month |
| **Clinic**     | ₹999/month (₹9,999/year)   | Up to 3 doctors, 5 staff logins, TV display, reports, 500 SMS/WhatsApp                                |
| **Hospital**   | Custom (from ₹2,999/month) | Many doctors/departments, multi-branch, branding, priority support                                    |
| Add-ons        | Pay as you go              | Extra message packs, extra staff seats                                                                |

Notes:

- Prices shown **exclusive of 18% GST**.
- Yearly plans with ~2 months free improve cash flow and reduce churn.
- **Patients always use Baari free.** Later revenue options: optional small "priority booking" fee, or featured listing for clinics in search. Not in MVP.

### 12.2 Running costs (approximate, verify current prices before launch)

| Item                           | Pilot (10 clinics) | 300 clinics                                       |
| ------------------------------ | ------------------ | ------------------------------------------------- |
| Supabase                       | Free → Pro ~$25/mo | Pro + compute add-on, ~$60–110/mo                 |
| Vercel / hosting               | Free               | ~$20/mo                                           |
| FCM push                       | Free               | Free                                              |
| SMS / WhatsApp                 | A few hundred ₹    | Mostly covered by plan quotas; ~paise per message |
| Sentry, PostHog, uptime        | Free tiers         | Free → small paid                                 |
| Domain (`baari.in` or similar) | ~₹1,000/year       | same                                              |
| Google Play developer account  | $25 once           | —                                                 |
| Razorpay                       | ~2% of revenue     | ~2% of revenue                                    |

At 300 clinics on Starter: revenue ≈ ₹1.5 lakh/month vs infrastructure under ₹15,000/month. Software margins are high; the real costs are **sales and support** (visiting clinics, onboarding receptionists).

### 12.3 Go-to-market

1. **Pilot:** 5–10 clinics in your own city, free for 3 months, in exchange for weekly feedback. Sit with receptionists for a day each.
2. **Proof:** collect numbers (patients tracking live, fewer desk questions, reviews), testimonial videos from doctors.
3. **Local sales:** visit clinics in clusters (same area/hospital building), partner with medical reps who already visit doctors daily, IMA local chapter events.
4. **Built-in growth:** every token and tracking link says "Powered by Baari"; patients who see it ask their other doctors for it; the QR poster in waiting rooms is a billboard.
5. **Later:** patient-side discovery (find a doctor near you with short queue _right now_), which turns Baari into a marketplace.

---

## 13. Roadmap and milestones

Estimates assume one full-time developer (with me helping write the code). Adjust once we know your availability.

| Phase                               | Duration   | Deliverables                                                                                                                                                                                                          |
| ----------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0. Foundations**                  | Week 1     | Monorepo, CI, Supabase projects (dev/staging/prod), design tokens, i18n setup, ADRs, privacy policy draft. Company/GST/DLT paperwork started in parallel (it takes weeks).                                            |
| **1. Core queue backend**           | Weeks 2–3  | Schema + migrations, RLS, all queue RPC functions, pgTAP tests, outbox + push worker, seed data.                                                                                                                      |
| **2. Clinic mode**                  | Weeks 3–5  | App shell (Android + web), OTP login, role switch, clinic registration, doctors/schedules, staff invites, receptionist queue screen (NEXT, walk-in, skip, recall, undo, pause) incl. desk-PC web layout, doctor view. |
| **3. Patient mode + tracking link** | Weeks 5–7  | Clinic page via QR/link, booking, family members, live token screen, push (FCM + Web Push), check-in; public tracking page `/t/{code}`; PWA install prompt.                                                           |
| **4. Billing + admin**              | Weeks 7–8  | Razorpay subscriptions + webhooks, trial logic, plan limits, admin panel (verification, overrides, support view).                                                                                                     |
| **5. Pilot**                        | Weeks 9–12 | Web live at `app.baari.in`, Play Store internal/closed testing, onboard 5–10 clinics, daily fixes, measure. TV display + reports (P1) built during pilot.                                                             |
| **6. Public launch**                | Month 4    | Production release, marketing site, sales playbook, P1 features by demand.                                                                                                                                            |
| **Later**                           | Month 5+   | Native iOS app, multi-branch, public discovery, more languages, thermal printing, consultation payments, ABDM integration (if useful).                                                                                |

---

## 14. Risks and how we handle them

| Risk                                               | Impact                                  | Mitigation                                                                                                                   |
| -------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Receptionist forgets to press NEXT                 | Queue looks frozen, patients lose trust | Make NEXT effortless (doctor can press it too), "queue idle for 20 min" nudge to staff, show "last updated" time to patients |
| Most patients do not install the app               | Low value for clinic                    | No-app WhatsApp/SMS tracking link as a first-class feature                                                                   |
| Fake / spam bookings                               | Clinic loses trust                      | OTP, per-phone limits, arrival-based calling, clinic can disable remote booking                                              |
| Poor clinic internet                               | Actions fail                            | Retry with idempotency, offline banner, lightweight app, web fallback on desk PC                                             |
| SMS/WhatsApp setup delays (DLT, Meta verification) | Launch blocked                          | Start paperwork in week 1; push-only works meanwhile                                                                         |
| Doctors unwilling to pay                           | No revenue                              | Free pilot → prove value with numbers; low price; yearly discount; sell to receptionists' pain as much as doctors'           |
| Competitors (big booking apps add queues)          | Pressure                                | Focus on small clinics, Hindi-first, walk-in friendly, great support, low price; move fast locally                           |
| Data/privacy incident                              | Legal + reputation                      | Minimal data, RLS tests in CI, audit logs, DPDP-aligned policies, regular reviews                                            |
| Single vendor dependency (Supabase)                | Lock-in                                 | Plain Postgres + portable TypeScript; escape hatches in §11.2                                                                |

---

## 15. Decisions

### 15.1 Agreed (December 2026)

| #   | Topic                | Decision                                                                                                                  |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Name                 | **Baari**                                                                                                                 |
| 2   | Platforms            | **Web + Android** from day one, for patients and clinics. iOS users use the web app; native iOS later from the same code. |
| 3   | One app or two       | **One app with patient and clinic modes**, structured so it can be split later at low cost (§6.1).                        |
| 4   | Framework            | **React Native + Expo + Expo Router (TypeScript)**, one universal codebase (§7).                                          |
| 5   | Backend              | **Supabase (Postgres), Mumbai region**, with separate dev/staging/prod projects.                                          |
| 6   | Booking              | **Same-day only** for MVP; future-date booking is a P1 clinic setting.                                                    |
| 7   | Calling mode default | **Arrived-only** (people still at home are not called); clinics can switch to strict order.                               |
| 8   | Pricing              | **₹499 Starter / ₹999 Clinic / custom Hospital**, 30-day free trial, yearly plans with ~2 months free.                    |
| 9   | Pilot clinics        | None yet; you are recruiting. The pilot plan in §12.3 applies once we have 3–5.                                           |
| 10  | Roles                | **You:** review, test, product ideas, sales and client gathering. **Claude:** writes the code, docs and tests.            |
| 11  | Old Bhu-Setu project | **Removed** from the repository. Its Supabase and Vercel projects are to be deleted from their dashboards.                |

### 15.2 Still open (not blocking Phase 0)

- **Domain:** check `baari.in` / `baari.app` / `getbaari.in` availability and buy one.
- **Business entity + GST registration:** needed before charging clinics and for SMS DLT registration.
- **Play Store developer account:** a personal or organisation account (organisation accounts are better for a health app).
