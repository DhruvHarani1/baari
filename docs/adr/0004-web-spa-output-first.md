# 0004: Ship the web app as a single-page app first

- Status: Accepted (December 2026)

## Context

Expo Router can export the web app as a single-page app (`output: "single"`), as pre-rendered static pages, or with
server rendering. Most Baari pages are per-user or per-token (dynamic) and change every few seconds.

## Decision

Use `web.output: "single"` for now and host the build on a static host (Cloudflare Pages) with all paths falling back
to `index.html`.

## Consequences

- Simplest hosting, free, no server to run.
- The first load is the whole JS bundle. We will measure the tracking page (`/t/{code}`) on a slow Android phone in
  Phase 3; if it is too slow, we switch to static rendering or serve that page separately (a new ADR).
