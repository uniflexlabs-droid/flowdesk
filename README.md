# FlowDesk

FlowDesk, by Uniflex Labs: one workspace where an Indian creative or digital studio runs its client work, from lead to GST invoice and payment, with a client portal.

## Setup

Node `>=26`, pnpm 12.

1. `pnpm install`, then `pnpm exec playwright install chromium` for end-to-end tests.
2. Copy `.env.example` to `.env.local` and `.env.test.example` to `.env.test.local`, and fill them in for the Supabase **DEV** project. The app refuses to start, naming the variable, when one is missing (`lib/env.ts`).
3. `pnpm dev`, then open http://localhost:3000.

`pnpm dev` starts Next.js and the Inngest dev server together (jobs UI at http://localhost:8288); `pnpm dev:next` starts Next.js alone. Outside production, app email isn't sent: each email is written as JSON (HTML and plain text) to `tests/.outbox/` (git-ignored). Set `EMAIL_TRANSPORT=resend` with `RESEND_API_KEY` and `EMAIL_FROM` to send for real. Auth emails (sign-up, sign-in link, reset, email change) are sent by Supabase; their templates live in `supabase/templates/` and are pasted into the dashboard (Auth → Email templates) once custom SMTP is on (Supabase requires it to edit templates).

## Scripts

| Script | What it runs |
|---|---|
| `pnpm dev` | Next.js and the Inngest dev server (`pnpm dev:next` for Next.js alone) |
| `pnpm build` / `pnpm start` | Next.js |
| `pnpm typecheck` · `pnpm lint` | TypeScript; ESLint with the layer rules in mvp-plan §2.4, then the plan-name check (U10-AC-04) |
| `pnpm admin:set-plan <handle> <plan-key>` | Puts a workspace on a plan during beta (EN-04); asks for the handle again unless `FLOWDESK_ENV=dev` |
| `pnpm test` | Unit and component tests (Vitest) |
| `pnpm test:int` | Integration tests against DEV: use cases and jobs (`modules/*/application`, `lib/**`) |
| `pnpm db:test` | Database and cross-tenant tests in `tests/rls/` against DEV |
| `pnpm test:e2e` | Playwright + axe; builds and starts the app on port 3100, with the Inngest dev server (port 8288) so app email lands in `tests/.outbox/` |
| `pnpm db:types` | Regenerates `lib/database.types.ts` |

## CI and environments

| Workflow | When | What |
|---|---|---|
| `.github/workflows/ci.yml` | Every PR and every push to `main` | install → typecheck → lint → unit and component tests → push migrations to DEV → database tests → integration tests → build → end-to-end tests → `pnpm audit --audit-level high` (mvp-plan §5.6) |
| `.github/workflows/nightly.yml` | 02:00 IST, or by hand from the Actions tab | Full end-to-end suite on `main`, desktop and 360 px |

Both run against the hosted Supabase **DEV** project (ADR-0008) and share the concurrency group `dev-database`, so runs queue instead of testing DEV at the same time. There is no staging project yet (`docs/STATE.md`, 2026-11-29); Vercel previews use DEV too.

**GitHub secrets**, in the repository environment `dev` (Settings → Environments):
`SUPABASE_ACCESS_TOKEN`, `SUPABASE_DEV_PROJECT_REF`, `SUPABASE_DEV_DB_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `TEST_USER_A_EMAIL`, `TEST_USER_A_PASSWORD`, `TEST_USER_B_EMAIL`, `TEST_USER_B_PASSWORD`, `SUPABASE_DEV_SECRET_KEY`, `TEST_SUPABASE_URL`.

**Vercel** (project `flowdesk`, connected to this repo): every PR gets a preview deployment; `vercel.json` pins functions to `bom1` (Mumbai). Preview environment variables are the ones in `.env.example`, with DEV values. Background jobs on previews and production need an Inngest app with `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`; app email there goes through Resend (`RESEND_API_KEY`, `EMAIL_FROM`). `NEXT_PUBLIC_SITE_URL` is required for production builds; for previews set it to the project's preview branch domain and add that domain to DEV's Auth redirect URLs.

**A failed run:** open the run in the Actions tab; the first red step is the failure. For end-to-end failures, download the `playwright-report` artifact and open `playwright-report/index.html` (traces and screenshots are kept for failed tests).

How the project is built, unit by unit: `CLAUDE.md`, `docs/implementation/mvp-plan.md` and `docs/STATE.md`.
