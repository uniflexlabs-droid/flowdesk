@AGENTS.md

# CLAUDE.md

Rules for every session in this repo. Reasons live in `docs/`; this file holds only what is always true.

## What FlowDesk is

FlowDesk, by Uniflex Labs: one workspace where an Indian creative or digital studio runs its client work, from lead to quotation, scope, project, tasks, GST invoice and payment, with a client portal. Freelancer and Business workspaces. India only (INR, GST, UPI).
Built one unit at a time from `docs/implementation/mvp-plan.md`. Progress is in `docs/STATE.md`.

## Stack (versions differ from training data)

- **Next.js 16.4**, React 19.3, App Router, TypeScript strict + `noUncheckedIndexedAccess`. Read the guide in `node_modules/next/dist/docs/` before writing Next code. Middleware is **Proxy** (`proxy.ts`); `next.config.ts` enables `cacheComponents` and `partialPrefetching`, so session reads sit behind `<Suspense>`; route props use global helpers (`LayoutProps<"/">`).
- **Tailwind v4**, CSS-first in `app/globals.css` (`@theme inline`), no `tailwind.config`.
- **shadcn/ui on Base UI** (`@base-ui/react`, `base-nova`), not Radix: `render` prop, not `asChild`. `cn` from the `cn` package via `lib/utils.ts`.
- **Supabase** (Postgres, Auth, Storage), Mumbai, via `@supabase/ssr`. Zod 4, react-hook-form, TanStack Table v9, dnd-kit, Recharts 3, date-fns 4, sonner. Inngest, Resend, PostHog, Sentry arrive in their units.
- Full stack table: mvp-plan §2.1. No other runtime dependency without asking.

## Commands

pnpm (`pnpm@12`, Node `>=26`).

- `pnpm dev` (Next.js + Inngest dev server; `pnpm dev:next` for Next alone) · `pnpm build` · `pnpm lint` (includes the §2.4 boundary rules and the plan-name check) · `pnpm typecheck` · `pnpm test` (unit and component)
- `pnpm test:int`: integration tests for use cases and jobs (`modules/*/application/*.int.test.ts`, `modules/*/jobs/*.int.test.ts`, `lib/**/*.int.test.ts`) against DEV · `pnpm test:e2e`: Playwright + axe in `tests/e2e/`, builds and starts the app
- `pnpm db:test`: database and cross-tenant tests in `tests/rls/`, against the hosted **DEV** project (no local Supabase, no Docker; mvp-plan A-16)
- `pnpm db:types`: regenerate `lib/database.types.ts` from the linked project
- `pnpm admin:set-plan <handle> <plan-key>`: beta plans by hand (EN-04); secret key, confirms unless `FLOWDESK_ENV=dev`
- `supabase migration new <name>` then `supabase db push` to apply to DEV before running `pnpm db:test`
- `pnpm dlx shadcn@latest add <component>`, then restyle it (UI below)

## Folder map

No `src/`; `@/*` maps to the repo root. Full tree: mvp-plan §2.3.

- `app/` routes only. `app/auth/*` sign-in and sign-up, `app/onboarding/` workspace setup, `app/w/[handle]/(studio)/…` and `/portal/…` the app (from U09), `app/(dev)/styleguide/` the gallery
- `modules/<module>/` `index.ts` (browser-safe public API: rules, schemas, types) · `server.ts` (server-only public API: use cases) · `domain/` pure rules · `application/` one use case per file · `data/` Supabase reads and writes · `schemas.ts` · `actions.ts` (thin) · `components/` · `jobs/`
- `components/ui/` restyled shadcn primitives · `components/flowdesk/` shared composites
- `lib/` `client.ts` / `server.ts` Supabase clients (a new server client per request, never module-level), `middleware.ts` (`updateSession`, called by `proxy.ts`: no code between `createServerClient` and `getClaims()`, return `supabaseResponse` as-is), `auth/`, `database.types.ts`, and later `admin.ts`, `money.ts`, `dates.ts`, `env.ts` …
- `supabase/migrations/` schema history · `tests/rls/` database tests · `tests/e2e/` Playwright (from U01)
- `docs/` plan, STATE, product specs (`product/pages/01…`, `02…`), ADRs (`decisions/`), work orders (`specs/`), design prototype (`design/`)

## Hard rules

1. Every table has `workspace_id` and row-level security enabled in the migration that creates it, deny by default, with its policies and §5.3 tests. (Recorded exceptions without `workspace_id`: `profiles`, `rate_limits`, `private.reserved_handles`, and the plan catalogue `private.features`, `plans`, `plan_versions`, `plan_features`: global seed data outside the API; `india_states`: global, read-only GST state codes.)
2. Query with the user-scoped client (`lib/server.ts`, `lib/client.ts`). The secret-key client (`lib/admin.ts`, `server-only`) only in Inngest jobs, webhooks, test fixtures and the trusted flows a unit names (mvp-plan §2.6), and every query on it sets `workspace_id` (except the rate limiter, `lib/rate-limit.ts`, whose `rate_limits` table has none).
3. Money in integer paise (`bigint`, `_paise`), rates in basis points (`_bp`), quantities in thousandths (`_milli`). No floats for money.
4. Business rules live in `domain/`, once. Tax, totals, balances and invoice status are computed on the server, never taken from the browser. Never store invoice status or overdue state.
5. Import another module only through its `index.ts` or `server.ts`. `index.ts` stays browser-safe; use cases go in `server.ts`.
6. Never edit a migration that has reached `main` (a hook blocks it). Schema changes only through CLI migrations, never in the dashboard.
7. Never report a test as passing that didn't run.
8. Never read `.env` files or print secrets.
9. Plan limits are checked by feature key, never by plan name. Client-facing actions are never gated.
10. Issued and signed documents never change. Corrections go through credit notes or new versions.
11. No new runtime dependency without asking.
12. Every server action: Zod-parse input, resolve the workspace and check the role, call one use case, return a `Result`.

Use the `supabase` and `supabase-postgres-best-practices` skills for any schema, migration, RLS or auth work, and the `new-migration` skill for every migration.

## How to work

Follow the loop in mvp-plan §0.2 (the `build-slice` skill):

1. **Orient:** read mvp-plan §0–§1, `docs/STATE.md` and `git log -5`. Name the next unit and why.
2. **Check decisions:** a blocking decision without an answer in `STATE.md` means stop and ask.
3. **Draft the work order** in `docs/specs/` (template mvp-plan §0.4). Wait for "go" unless `STATE.md` says otherwise.
4. **Build** only what it says. Smallest coherent change, no scaffolding for later units.
5. **Verify:** `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test` (plus `pnpm test:e2e` when there are screens). Check pages at runtime with `pnpm dev` or the `run` skill.
6. **Update** every doc the work made untrue, and `STATE.md`. Commit as `U17a: short title`.
7. **Stop.** One work order per session.

Read plan sections by grep (`grep -n '^### U17 ' docs/implementation/mvp-plan.md`), never the whole file. Stop and ask when mvp-plan §0.5 says to.

## How to talk

- One question at a time, with a recommended answer.
- Report exactly what ran: passed, failed, not run, and why.
- Name deviations from the plan; never make them silently.

## UI

Before building or changing UI, read `DESIGN.md`; it is the source of truth, backed by `docs/design/flowdesk-workspace-prototype.html` (read its CSS for values; don't copy its markup or JS).

- `DESIGN.md` §0 Task 1 is mandatory before feature UI; tick its checklist as items are done.
- Restyle every new shadcn component in the same task. Never re-run `shadcn init` or `add --overwrite` on a restyled one.
- Light only: no `dark:` classes. No hard-coded hex, pixel radii or font names in feature code; tokens and variants only. No card shadows, no gradients (except the login hero), no emoji.
- Geist and Geist Mono via `next/font`; mono and `.num` for money, numbers, table dates, counts. Icons: `lucide-react`, `strokeWidth={1.8}`.
- Money via `Intl.NumberFormat("en-IN")` with ₹; dates like `09 Nov 2026`. Copy: short, plain, sentence case, human labels.
- Build only what the plan lists, in its order; the prototype shows more than the MVP.
