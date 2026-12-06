# 0002: Supabase (Postgres, Mumbai) with queue logic in database functions

- Status: Accepted (December 2026)

## Context

We need a relational database with transactions (token numbers, NEXT button), phone OTP login, realtime updates,
scheduled jobs and server functions, at the lowest cost and operational effort, with data kept in India.

## Decision

- Use **Supabase** in the **Mumbai (ap-south-1)** region: Postgres, Auth (phone OTP), Realtime, Edge Functions,
  pg_cron. Separate dev, staging and production projects.
- **All queue state changes happen in Postgres functions** (`book_token`, `call_next`, …) that lock the queue row,
  check permissions, write an event, and enqueue notifications in one transaction.
- **Row-Level Security on every table**, deny by default; clients cannot write `tokens` or `queues` directly.
- Side effects (push, SMS/WhatsApp, payments) run in Edge Functions fed by an outbox table.

## Consequences

- Correctness under concurrency (two receptionists, double taps, bad networks) comes from the database.
- Business logic in SQL needs strong tests: every function and policy gets pgTAP tests in CI.
- The core is portable: plain Postgres + TypeScript functions can move to any managed Postgres and a Node service.
