# STATE

Where the build is. Read at the start of every session, with mvp-plan §0–§1 and `git log -5`. Keep under 60 lines.

**Current unit:** U00, built and verified locally; waiting for the founder to commit it and protect `main`.
**Next unit:** U01 — Scaffold, toolchain and CI (Partly built; see mvp-plan §0.6).
**Work orders need review:** yes. Show each `docs/specs/` work order and wait for "go".

## Unit status

| Unit | Status | Note |
|---|---|---|
| U00 | Built, not committed | Work order `docs/specs/U00-repo-instructions-docs.md`. Branch protection on `main` not done |
| U01 | Partly built | Scaffold, TS strict, ESLint, Prettier, Vitest exist. No Playwright, `lib/env.ts`, Sentry, CI, boundary lint |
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

2026-11-29 (U00): docs only, no app code changed. Migration-guard hook pipe-tested (blocks a migration on `main`, allows new ones). `CLAUDE.md` 87 lines, starts with `@AGENTS.md`. `pnpm typecheck` passed, `pnpm lint` passed, `pnpm test` passed (3 files, 70 tests). `pnpm db:test` not run (no database change).
