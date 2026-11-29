# FlowDesk

FlowDesk, by Uniflex Labs: one workspace where an Indian creative or digital studio runs its client work, from lead to GST invoice and payment, with a client portal.

## Setup

Node `>=26`, pnpm 12.

1. `pnpm install`, then `pnpm exec playwright install chromium` for end-to-end tests.
2. Copy `.env.example` to `.env.local` and `.env.test.example` to `.env.test.local`, and fill them in for the Supabase **DEV** project. The app refuses to start, naming the variable, when one is missing (`lib/env.ts`).
3. `pnpm dev`, then open http://localhost:3000.

## Scripts

| Script | What it runs |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm typecheck` · `pnpm lint` | TypeScript; ESLint with the layer rules in mvp-plan §2.4 |
| `pnpm test` | Unit and component tests (Vitest) |
| `pnpm test:int` | Use-case integration tests against DEV |
| `pnpm db:test` | Database and cross-tenant tests in `tests/rls/` against DEV |
| `pnpm test:e2e` | Playwright + axe; builds and starts the app on port 3100 |
| `pnpm db:types` | Regenerates `lib/database.types.ts` |

How the project is built, unit by unit: `CLAUDE.md`, `docs/implementation/mvp-plan.md` and `docs/STATE.md`.
