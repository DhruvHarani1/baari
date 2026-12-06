# 0003: pnpm + Turborepo monorepo with shared packages

- Status: Accepted (December 2026)

## Decision

One repository with `apps/` and `packages/`, managed by **pnpm workspaces** (with `nodeLinker: hoisted`, which
React Native's Metro bundler handles most reliably) and **Turborepo** to run lint, typecheck, test and build across
packages with caching. Shared packages export TypeScript source directly (no build step).

| Package       | Purpose                                                                           |
| ------------- | --------------------------------------------------------------------------------- |
| `@baari/core` | Pure domain logic, fully unit-tested, no React or platform code                   |
| `@baari/i18n` | All text; Hindi must define every English key (enforced by TypeScript and a test) |
| `@baari/ui`   | Design tokens and cross-platform primitives                                       |
| `@baari/api`  | The only way apps reach the backend                                               |

## Consequences

Backend-facing logic and text can be reused by future surfaces (a lighter tracking page, a separate store app)
without copying code. One lockfile and one CI pipeline.
