# 0001: One universal Expo app for Android + web, with patient and clinic modes

- Status: Accepted (December 2026)

## Context

Baari must run on Android and on the web from day one. Many doctors and receptionists do not want to install an
app and will use a desk PC; iPhone users have no native app yet. There is effectively one developer, so every
screen built twice is a real cost.

## Decision

- Build **one React Native app with Expo + Expo Router (TypeScript)** that targets Android and web (and iOS later)
  from the same code.
- Ship it as **one app ("Baari") with a patient mode and a clinic mode**. Clinic mode is shown only to users with a
  clinic membership. The TV display and admin panel are web-only routes.
- Keep patient and clinic screens in separate route groups (`(patient)`, `(clinic)`) that share only `packages/*`,
  so splitting into two store apps later is a configuration change.

## Alternatives considered

- **Flutter:** strong on mobile, but Flutter Web has a heavy first load and is weak for shareable links, which are
  central for us (tracking links). Dart would also not be shared with the TypeScript backend.
- **Next.js website + separate React Native app:** best web performance, but every screen built twice.
- **Two separate apps (patient / clinic):** cleaner store listings, but double release work; doctors are also
  patients, so one account and one app is simpler.

## Consequences

- One codebase, one release process, one design system.
- Web bundle is heavier than a hand-written website (~1 MB uncompressed today). We watch the public tracking page's
  load time on slow phones; if needed we serve that one page separately (it is small).
- Native-only features (some notification and camera APIs) need web fallbacks; we design for both from the start.
