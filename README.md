# Baari

**Live digital token queue for clinics and hospitals.** Patients watch their turn from home ("Meri baari kab?"); the receptionist presses one NEXT button; everyone's screen updates and the next patients get notified.

- **Patients:** Android app or web (`app.baari.in`), or a no-login tracking link sent by WhatsApp/SMS.
- **Clinics:** the same app in clinic mode: doctor, receptionist and owner, on Android or a desk PC browser.

Product, system design, database and roadmap: **[docs/PLAN.md](docs/PLAN.md)**. Accounts and access needed from the founder: **[docs/WHAT-I-NEED-FROM-YOU.md](docs/WHAT-I-NEED-FROM-YOU.md)**.

## Repository layout

```
apps/baari/        Expo Router app → Android + web (iOS later)
packages/core/     Queue logic: people ahead, next to call, wait estimates, phone numbers
packages/i18n/     All user-facing text (English + Hindi)
packages/ui/       Design tokens and shared components
packages/api/      Backend client (Supabase)
supabase/          Database migrations, Edge Functions, local config
docs/              Plan, architecture decisions (adr/), runbooks, legal drafts
```

## Getting started

Requirements: Node 22+, pnpm (`corepack enable pnpm`), Docker (only for the local database).

```bash
pnpm install
pnpm web          # run the app in the browser
pnpm android      # run on an Android device/emulator (Expo)
pnpm check        # format, lint, typecheck, unit tests (same as CI)
pnpm build:web    # production web build → apps/baari/dist
pnpm db:start     # local Supabase (Postgres, Auth, Realtime) in Docker
```

Copy `.env.example` to `apps/baari/.env.local` and fill in the values printed by `pnpm db:start`.

Current status: **ready to deploy**. Built and tested locally: clinic mode (registration, live queue desk, staff, QR poster, TV display, reports, billing), patient mode (clinic page from QR, booking for family, live token screen, check-in, public `/t/{code}` link), admin panel (`/admin`), and Edge Functions for notifications, Razorpay and OTP SMS. 141 database tests (`pnpm db:test`, needs `pnpm db:start`). Deploy: `docs/runbooks/deploy.md`. Launch docs: `docs/launch/`. Local demo logins: +91 99999 00001 (doctor/owner), 00002 (receptionist), 00003 (patient), 00009 (platform admin), OTP 123456.
