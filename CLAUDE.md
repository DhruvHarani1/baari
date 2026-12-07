# Working on Baari

Baari is a live clinic token-queue product (patients + clinics) for India. The full plan is `docs/PLAN.md`; read the
relevant section before building a feature. Architecture decisions are in `docs/adr/`.

## Rules

- **Platforms:** Android + web from one Expo Router codebase (`apps/baari`). Everything must work on both; web must
  also work on a desk PC (wide layout) and on iPhone Safari.
- **Shared code goes in `packages/`.** Pure logic in `@baari/core` (with unit tests), text in `@baari/i18n`,
  visual primitives and tokens in `@baari/ui`, backend access only through `@baari/api`.
- **No hard-coded user-facing text.** Add the key to `packages/i18n/src/en.ts` and `hi.ts` (the build fails if Hindi
  is missing a key).
- **Queue state changes only through Postgres functions** (docs/PLAN.md §8.2). Clients never update `tokens`/`queues`
  directly. Every table has Row-Level Security; every RLS policy and queue function gets a pgTAP test.
- **Never commit secrets.** Only public `EXPO_PUBLIC_*` values may reach the app; the Supabase service-role key,
  Razorpay and SMS keys live only in server-side secrets.
- **Privacy:** collect the minimum; never log full phone numbers (use `maskPhone`); medical data only in the
  hospital modules, behind `private.can` permissions (docs/adr/0006); platform admins never see it.
- **Patient and clinic code stay separate** (`(patient)` vs `(clinic)` route groups) so the app can be split later.
- Database changes only through new files in `supabase/migrations/`; never edit an applied migration.

## Commands

`pnpm check` (format + lint + typecheck + tests) must pass before committing. `pnpm build:web` must succeed.
Expo-specific guidance: `apps/baari/AGENTS.md`.
