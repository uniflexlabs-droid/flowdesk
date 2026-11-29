# STATE

Where the build is. Read at the start of every session, with mvp-plan §0–§1 and `git log -5`. Keep under 60 lines.

**Current unit:** none; U01a merged (PR #2).
**Next unit:** U01b — CI (GitHub Actions), Vercel in `bom1`, Supabase staging. No Sentry work (deferred to the beta gate).
**Work orders need review:** yes. Show each `docs/specs/` work order and wait for "go".

## Unit status

| Unit | Status | Note |
|---|---|---|
| U00 | Done | Merged in PR #1. Branch protection on `main` waits for CI (Q-03) |
| U01 | Partly built | U01a done, merged in PR #2 (test projects, Playwright + axe, boundary lint, `lib/env.ts`, Sentry init, `/` redirect). U01b not started |
| U02 | Partly built | Tokens and fonts; auth components restyled. `DESIGN.md` §0 checklist tracks the rest |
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

2026-11-29 (U01a): `pnpm typecheck` passed, `pnpm lint` passed, `pnpm test` passed (7 files, 101 tests: unit + component, incl. boundary lint), `pnpm test:int` passed (no test files yet), `pnpm db:test` passed (1 file, 13 tests, DEV), `pnpm test:e2e` passed (2 tests: desktop and 360 px, with `pnpm build`). U01-AC-03 checked by hand: `pnpm dev` and `pnpm build` with `NEXT_PUBLIC_SUPABASE_URL` blank both stop with "NEXT_PUBLIC_SUPABASE_URL is missing".
