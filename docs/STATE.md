# STATE

Where the build is. Read at the start of every session, with mvp-plan §0–§1 and `git log -5`. Keep under 60 lines.

**Current unit:** none. U01b (local), U02a and U02b built on branch `u01b-ci` and committed there; not pushed.
**Next unit:** U03 core libraries (`lib/logger.ts`, request IDs, `Result`, `MoneyDisplay`/`MoneyInput`, `DateDisplay`/`DatePicker`, Calendar restyle). U01b still needs its first CI run (`dev` secrets) and the `bom1` check.
**Work orders need review:** yes. Show each `docs/specs/` work order and wait for "go".

## Unit status

| Unit | Status | Note |
|---|---|---|
| U00 | Done | Merged in PR #1. Branch protection on `main` waits for CI (Q-03) |
| U01 | Partly built | U01a done, merged in PR #2 (test projects, Playwright + axe, boundary lint, `lib/env.ts`, Sentry init, `/` redirect). U01b built locally (CI, nightly, `vercel.json`); waits on its first green CI run and the `bom1` preview check. Staging deferred |
| U02 | Done (local) | U02a primitives and U02b patterns, gallery at `/styleguide` (public; 404 in production unless `STYLEGUIDE_ENABLED`). Calendar, Table, Chart restyled in U03, U13, U39. Becomes Done when merged with green CI |
| U03 | Partly built | `lib/client.ts`, `lib/server.ts`, `lib/middleware.ts`, `proxy.ts` |
| U04, U05 | Not started | |
| U06 | Partly built | `workspaces`, `workspace_members`, `profiles`, `create_workspace(name, kind)`, cross-tenant tests |
| U07 | Partly built | Sign-up, check email, verify, onboarding. Gaps vs PG-01: fields asked at sign-up instead of `/onboarding`, no team size, name limit 80 not 60, no Turnstile |
| U08 | Partly built | Login, forgot and update password, `next` handling, sign-out |
| U09–U47 | Not started | Placeholder `app/(app)/dashboard/` is replaced in U09 |

## Decisions since the plan

| Date | Decision | Where |
|---|---|---|
| 2026-11-29 | Repo layout: no `src/`; routes and paths as they exist | mvp-plan header, §2.3 |
| 2026-11-29 | Keep `workspace_members` and `kind` | ADR-0007 |
| 2026-11-29 | No local Supabase or Docker; tests against hosted DEV; no pgTAP | ADR-0008, A-16 |
| 2026-11-29 | Final design is `docs/design/flowdesk-workspace-prototype.html` | mvp-plan §4.1 |
| 2026-11-29 | Sentry account, DSN and source maps deferred to the beta gate. The U01a code stays in and is off without a DSN; later units call Sentry as planned and tests stub it | mvp-plan §6.3 beta gate, U01 |
| 2026-11-29 | Supabase staging project deferred. U01b builds CI and Vercel only; previews point at DEV; U01 stays Partly built until staging exists | `docs/specs/U01b-ci-vercel-staging.md` |
| 2026-11-29 | App and company names live in `lib/brand.ts` (`APP_NAME`, `COMPANY_NAME`, `COMPANY_WORDMARK`); UI, page titles (root layout title template) and later emails read them. Pages set short titles only | `lib/brand.ts`, `app/layout.tsx` |
| 2026-11-29 | Founder skipped ahead to app work with U01b uncommitted; U02 next, as the plan orders | this file |
| 2026-11-29 | `/styleguide` is public and 404s in production unless `STYLEGUIDE_ENABLED=true` (set only by Playwright's web server) | `lib/styleguide.ts`, DESIGN.md 1.6 |

## Open questions

| ID | Question | Recommendation | Needed by |
|---|---|---|---|
| Q-01 | Do GST and totals run in TypeScript `domain/` (plan §2.15) or in Postgres functions (old `CLAUDE.md`)? | TypeScript `domain/`, server-side; triggers only for cached totals | U22 |
| Q-02 | Helper schema: keep the existing `private` or create `app` (plan §3.2)? | Keep `private` | U04 |
| Q-03 | Protect `main` on GitHub (PRs only, CI required)? Needs the founder's go | Yes, once CI exists (U01) | U01 |
| A-04 | Task time = working hours only? | As in plan | U19 (blocking) |
| A-12 | Build time adjustment requests? | — | U41 |
| A-13 | CA review of invoices | Book before U27 | Beta (blocking) |
| PR-Q-1–4 | Approve plans and prices | See pricing §9 | U10 |
| SU-AS-02 | Terms of Service and Privacy Policy pages | — | Public sign-up |

## Last verified state

2026-11-29 (U02b, local, branch `u01b-ci`): `pnpm typecheck` passed, `pnpm lint` passed, `pnpm test` passed (16 files, 136 tests), `pnpm test:int` passed (no test files yet), `pnpm db:test` passed (13 tests, DEV), `pnpm test:e2e` passed (14 tests at desktop and 360 px: root smoke, segmented control, gallery axe, keyboard paths for Dialog, Sheet, DropdownMenu and ConfirmDialog; with `pnpm build`). Manual: production build without the flag serves `/styleguide` as 404. Not run: GitHub Actions (no `dev` secrets yet), Vercel `bom1` check (U01-AC-01, AC-04).
