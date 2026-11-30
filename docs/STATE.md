# STATE

Where the build is. Read at the start of every session, with mvp-plan §0–§1 and `git log -5`. Keep under 60 lines.

**Current unit:** U03a core libraries, in review on branch `u03a-core-libraries` (all checks passed locally on 2026-11-30).
**Next unit:** U03b money and date components (`MoneyDisplay`, `MoneyInput`, `DateDisplay`, `DatePicker`, Calendar restyle).
**Work orders need review:** yes. Show each `docs/specs/` work order and wait for "go".

## Unit status

| Unit | Status | Note |
|---|---|---|
| U00 | Done | Merged in PR #1. `main` protected (Q-03) |
| U01 | Partly built | U01a done, merged in PR #2 (test projects, Playwright + axe, boundary lint, `lib/env.ts`, Sentry init, `/` redirect). U01b merged in PR #4 (CI, nightly, `vercel.json`): CI green on the PR (U01-AC-01), preview served from `bom1` (U01-AC-04). Staging deferred |
| U02 | Done | U02a primitives and U02b patterns, gallery at `/styleguide` (public; 404 in production unless `STYLEGUIDE_ENABLED`). Merged in PR #4. Calendar, Table, Chart restyled in U03, U13, U39 |
| U03 | Partly built | U03a built: `lib/{errors,result,request-id,logger,money,dates,validators,analytics,admin}.ts`, request IDs in `proxy.ts`. U03b (components) next |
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
| 2026-11-29 | `main` protected: PRs only, `ci` check required and branch up to date, applies to admins, no force-push or deletion, no review approval required (solo founder) (Q-03) | GitHub branch settings |
| 2026-11-29 | `/styleguide` is public and 404s in production unless `STYLEGUIDE_ENABLED=true` (set only by Playwright's web server) | `lib/styleguide.ts`, DESIGN.md 1.6 |
| 2026-11-30 | Money rounds half away from zero (12.5 → 13, −12.5 → −13), so a credit note is exactly the negative of its invoice. CA to confirm (A-13) | `lib/money.ts`, mvp-plan §2.15, ADR-0004 |
| 2026-11-30 | `tsconfig` target ES2017 → ES2020 for BigInt literals (type-check only; Next compiles with SWC) | `tsconfig.json` |

## Open questions

| ID | Question | Recommendation | Needed by |
|---|---|---|---|
| Q-01 | Do GST and totals run in TypeScript `domain/` (plan §2.15) or in Postgres functions (old `CLAUDE.md`)? | TypeScript `domain/`, server-side; triggers only for cached totals | U22 |
| Q-02 | Helper schema: keep the existing `private` or create `app` (plan §3.2)? | Keep `private` | U04 |
| A-04 | Task time = working hours only? | As in plan | U19 (blocking) |
| A-12 | Build time adjustment requests? | — | U41 |
| A-13 | CA review of invoices | Book before U27 | Beta (blocking) |
| PR-Q-1–4 | Approve plans and prices | See pricing §9 | U10 |
| SU-AS-02 | Terms of Service and Privacy Policy pages | — | Public sign-up |
| Q-04 | PostHog region (EU or US) for `POSTHOG_HOST` when the account is created | EU (`https://eu.i.posthog.com`) | First real `track()` call |

## Last verified state

2026-11-29 (PR #4, GitHub Actions on `94cfb06`): typecheck, lint, `pnpm test` (136 tests), migrations to DEV (up to date), `pnpm db:test` (13 tests), `pnpm test:int` (no test files yet), build, `pnpm test:e2e` (14 tests at desktop and 360 px, no retries) and `pnpm audit` (no known vulnerabilities) all passed. Locally the e2e suite also passed 15 times over with retries off (210 runs). Vercel preview built and served from `bom1`. Manual: production build without the flag serves `/styleguide` as 404.
