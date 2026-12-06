# STATE
Where the build is. Read at the start of every session, with mvp-plan §0–§1 and `git log -5`. Keep under 60 lines.

**Current unit:** U09a built on branch `u09a-app-shell` (PR to open). **Next unit:** U09b first-run dashboard and setup checklist registry (after U09a merges).
**Work orders need review:** yes. Show each `docs/specs/` work order and wait for "go".

## Unit status

| Unit | Status | Note |
|---|---|---|
| U00 | Done | Merged in PR #1. `main` protected (Q-03) |
| U01 | Partly built | U01a done, merged in PR #2 (test projects, Playwright + axe, boundary lint, `lib/env.ts`, Sentry init, `/` redirect). U01b merged in PR #4 (CI, nightly, `vercel.json`): CI green on the PR (U01-AC-01), preview served from `bom1` (U01-AC-04). Staging deferred |
| U02 | Done | U02a primitives and U02b patterns, gallery at `/styleguide` (public; 404 in production unless `STYLEGUIDE_ENABLED`). Merged in PR #4. Calendar restyled in U03b; Table, Chart in U13, U39 |
| U03 | Done | U03a merged in PR #6, U03b in PR #7: `lib/{errors,result,request-id,logger,money,dates,validators,analytics,admin}.ts`, request IDs in `proxy.ts`. U03b: Calendar restyled, `MoneyDisplay`, `MoneyInput`, `DateDisplay`, `DatePicker` in `components/flowdesk/`; `lib/dates.ts` off `TZDate` (prerender fix) |
| U04 | Done | Merged in PR #8. Migrations `u04_database_foundations` and `u04_audit_log_guard_check` on DEV: extensions, `audit_log` + `write_audit`/`write_audit_system`, `rate_limits` + `rate_limit_hit`, `tables_without_rls`, `audit_log_guard_check`. `lib/rate-limit.ts`, `tests/fixtures/factories.ts`, actor helpers, `_template.test.ts`. `assert_entity` moved to U16. DEV has Supabase's `ensure_rls` event trigger; the `tables_without_rls` guard stays, as other projects may lack it |
| U05 | Done | Merged in PR #9. Inngest (`lib/jobs/`, `/api/inngest`, dev server in `pnpm dev`), `EmailSender` port with Resend and capture (`tests/.outbox/`) adapters, `email/send` job, `emails/` base layout, auth templates in `supabase/templates/`, daily `rate_limits` sweep (F-01). Templates go into Supabase (DEV too) with Resend SMTP at the beta gate: Supabase won't edit templates without custom SMTP (founder, 2026-12-03) |
| U06 | Done | U06b merged in PR #11. U06a merged in PR #10: migration `u06_identity_data` on DEV (role helpers, handles + `private.reserved_handles` + `workspace_handle_history`, membership `client_id`/`job_title`, one Owner per workspace and per account, `invitations`, idempotent `create_workspace(name, kind, team_size_band, full_name)`, `accept_invitation`, `set_last_workspace`, tighter client visibility), §5.3 tests with a `client` actor. U06b: `modules/identity` (`resolveLanding`, `workspaceLandingPath`), `lib/auth/guards.ts` (`requireUser`, `requireMember`, `requireClient`, `loadMembership`). `post-auth.ts` switches to `resolveLanding` in U08b |
| U07 | Done | U07a merged in PR #12, U07b in PR #13: `/onboarding` with Your name, type (no default), 2–60 workspace name, Business-only team size; `createWorkspace` use case in `modules/identity/server.ts`, `workspace_created`. Migration `u07_workspace_name_60` on DEV |
| U08 | Done | U08a merged in PR #14, U08b in PR #15: one sign-in page (no role switch), PG-02 §8 copy, app limits on password sign-in (`signin`: 10/email, 30/IP per 15 min) and reset, `signed_in` (`lib/auth/signed-in.ts`), expired reset link → new reset link, Google failure → `/auth/login?error=oauth`. 30-day session inactivity (SI-AS-02) in `supabase/config.toml`, on hosted projects at the beta gate (paid plan; DEV keeps the default). U08b (`docs/specs/U08b-landing-sign-out.md`): every sign-in lands through `resolvePostAuthPath` in `modules/identity/server.ts`; guarded placeholders `/w/[handle]/(studio)/dashboard` and `/w/[handle]/portal`, `/w/[handle]` role redirect, `/dashboard` redirects to the landing, `/no-workspace`, `no-access` info notice |
| U09 | Partly built | U09a (`docs/specs/U09a-app-shell.md`): studio layout, `NAV_ITEMS` config (items hidden until their unit builds the page), sidebar, top bar with breadcrumb, account menu with switcher and Log out, mobile sheet, one 404 (`app/not-found.tsx`), studio error page. U09b next: dashboard first run and checklist |
| U10–U47 | Not started | U14 replaces the portal placeholder |

## Decisions since the plan

| Date | Decision | Where |
|---|---|---|
| 2026-11-29 | Repo layout: no `src/`; routes and paths as they exist. Keep `workspace_members` and `kind` (ADR-0007) | mvp-plan header, §2.3 |
| 2026-11-29 | No local Supabase or Docker; tests against hosted DEV; no pgTAP (ADR-0008). Final design is `docs/design/flowdesk-workspace-prototype.html` | A-16, mvp-plan §4.1 |
| 2026-11-29 | Sentry account, DSN and source maps deferred to the beta gate. The U01a code stays in and is off without a DSN; later units call Sentry as planned and tests stub it. Supabase staging project deferred. U01b builds CI and Vercel only; previews point at DEV; U01 stays Partly built until staging exists | mvp-plan §6.3 beta gate, U01, `docs/specs/U01b-ci-vercel-staging.md` |
| 2026-11-29 | App and company names live in `lib/brand.ts` (`APP_NAME`, `COMPANY_NAME`, `COMPANY_WORDMARK`); UI, page titles (root layout title template) and later emails read them. Pages set short titles only | `lib/brand.ts`, `app/layout.tsx` |
| 2026-11-29 | `main` protected: PRs only, `ci` check required and branch up to date, applies to admins, no force-push or deletion, no review approval required (solo founder) (Q-03). `/styleguide` is public and 404s in production unless `STYLEGUIDE_ENABLED=true` (set only by Playwright's web server) | GitHub branch settings, `lib/styleguide.ts`, DESIGN.md 1.6 |
| 2026-11-30 | Money rounds half away from zero (12.5 → 13, −12.5 → −13), so a credit note is exactly the negative of its invoice. CA to confirm (A-13) | `lib/money.ts`, mvp-plan §2.15, ADR-0004 |
| 2026-11-30 | `tsconfig` target ES2017 → ES2020 for BigInt literals (type-check only; Next compiles with SWC). `@date-fns/tz` removed: its `TZDate` reads the clock on construction, which Next's prerender rejects. Time zones go through `Intl.DateTimeFormat` in `lib/dates.ts` | `tsconfig.json`, `lib/dates.ts`, mvp-plan §2.1, ADR-0001 |
| 2026-12-01 | Database helpers stay in schema `private`, not `app` (Q-02, decided 2026-11-30); mvp-plan §3.2 renamed. `rate_limits` has no `workspace_id`: second recorded exception after `profiles` (limits run before a workspace exists; secret key only, hashed keys). The rate limiter is a named trusted flow | CLAUDE.md rules 1–2, mvp-plan §2.6, §3.1 |
| 2026-12-02 | `cross-spawn` pinned to `^7.1.2` by override (GHSA-ghv9-86vm-4v8m, critical; dev tooling via the shadcn CLI) so CI's audit passes. Outside U04's scope, shipped in its PR | `pnpm-workspace.yaml` |
| 2026-12-03 | Q-05 deferred to U08–U09; U05 uses one site URL. Resend SMTP for auth email and the templates on staging/production move to the beta gate (no such projects yet). Emails use literal colours from `emails/theme.ts` (DESIGN.md "Email" exception). `proxy.ts` skips `/api/inngest`. `inngest-cli` runs through `pnpm dlx` (pinned), not as a dependency: its `tar`/`adm-zip` failed the audit and can't be overridden | mvp-plan U05, §6.3, DESIGN.md |
| 2026-12-03 | `reserved_handles` lives in schema `private` with no `workspace_id`: third recorded exception to hard rule 1 (global seed list, outside the API) | CLAUDE.md rule 1, mvp-plan §3.1, U06 |
| 2026-12-05 | DEV (`flowdesk-dev`) Auth limit on sign-ups and sign-ins is 1000 per 5 min (founder); staging and production keep Supabase's defaults. Auth also smooths sign-ins per IP to about 3 a second (burst ~10), so `db:test` files run one at a time (`fileParallelism: false`, timeouts 60 s / 90 s), sign-ins retry a 429 with exponential backoff (`signInWithRetry`), and tests that need only an ID use sign-in-free accounts (`createTestAccount`) | `vitest.config.mts`, `tests/fixtures/factories.ts` |
| 2026-12-05 | U07a: Turnstile behind `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (script tag, no package), off until the beta gate. DEV has no custom SMTP, so e2e makes new accounts with `generateLink`; the page's own send runs only with `E2E_AUTH_EMAIL=true`. `track()` takes `userId` without a workspace; `signup_method` in user metadata is for analytics only | `docs/specs/U07a-sign-up-auth-routes.md`, mvp-plan §6.3 |
| 2026-12-05 | U07b: modules export browser-safe code (domain, schemas, types) from `index.ts` and use cases from `server.ts` (`server-only`); lint enforces it. Workspace names 2–60 (schema, `create_workspace`, `not valid` table check; old rows keep up to 80). Workspace time zone stays `Asia/Kolkata`, not the browser's (deviation from SU-AS-01; editable in U12). Landing stays `/dashboard` until U09 | mvp-plan §2.3–§2.4, U07, CLAUDE.md rule 5, `docs/specs/U07b-workspace-setup.md` |
| 2026-12-05 | Q-05 closed (ADR-0009, supersedes the 2026-11-30 `client.<site>` decision): portal at `/w/<handle>/portal` with its own layout, host-only sessions, no `client.<site>`. Partial white-label (logo, colours) in U14; full white-label custom domains later, with per-host sign-in, Proxy host lookup, app-sent portal emails, email links only. U08b pulls the guarded workspace placeholders forward from U09/U14 (founder) | ADR-0009, mvp-plan U08, U09, U14 |
| 2026-12-06 | U09a: every §4.4 sidebar item is in `NAV_ITEMS` with roles, feature key and building unit, hidden until that unit ships its page (each unit flips `available`). Members keep Dashboard until U18. Switching is a server action (`workspace_switched`). One root 404; a 404 found after streaming keeps status 200 and the page title (follow-up) | `modules/identity/domain/navigation.ts`, mvp-plan U09 |
| 2026-12-02 | `write_audit` lives in `public`, callable by staff of that workspace as themselves; jobs use `write_audit_system`. Kept after review, with known limits: a separate call, not the action's transaction (deviation from §2.10), and `entity_id` unchecked until U16 | mvp-plan §2.10, U04, `docs/specs/U04-database-foundations.md` |

## Open questions

| ID | Question | Recommendation | Needed by |
|---|---|---|---|
| Q-01 | Do GST and totals run in TypeScript `domain/` (plan §2.15) or in Postgres functions (old `CLAUDE.md`)? | TypeScript `domain/`, server-side; triggers only for cached totals | U22 |
| A-04 | Task time = working hours only? | As in plan | U19 (blocking) |
| A-12 | Build time adjustment requests? | — | U41 |
| A-13 | CA review of invoices | Book before U27 | Beta (blocking) |
| PR-Q-1–4 | Approve plans and prices | See pricing §9 | U10 |
| SU-AS-02 | Terms of Service and Privacy Policy pages | — | Public sign-up |
| Q-08 | Feature key and plan for full white-label custom domains (pricing §7 "Later") | Add when custom domains are priced (ADR-0009) | Custom-domain unit |
| Q-06 | `signup_started` (PG-01 §10) is a browser event; add `posthog-js` (new dependency) or send it from the server? | Decide with the first browser event; until then it isn't sent | Beta |
| Q-07 | Supabase sees the app server's IP on every auth call from a server action, so its per-IP sign-in and sign-up limits count all users together (seen in U08a's tests). Pass the client IP, or raise the hosted limits? | Check Supabase's support for a forwarded client IP; else raise the limits and rely on the app's own per-IP limits | Beta |
| Q-09 | `account_created` is dropped (`analytics_event_dropped`): the PII filter takes the request-ID property for an email or phone number. Fix the filter or the property (U07a code) | Fix with the next analytics touch | Beta |
| Q-04 | PostHog region (EU or US) for `POSTHOG_HOST` when the account is created | EU (`https://eu.i.posthog.com`) | First real `track()` call |

## Last verified state
2026-12-06, locally on `u09a-app-shell`: typecheck, lint, `pnpm test` (534), `pnpm test:int` (36), `pnpm db:test` (245, DEV) passed. `pnpm test:e2e --workers=2`: 77 passed, 1 failed (`auth/onboarding.spec.ts`, Business setup on desktop: the form briefly renders twice). The same spec fails on the base commit too (flake, follow-up in the U09a work order). Shell and landing specs passed on their own (24 of 24). With default workers, DEV's sign-in throttle (Q-07) stalled sign-ins, so run e2e with two workers locally. Not run: Google sign-in (manual; provider off), `E2E_AUTH_EMAIL=true` (no custom SMTP on DEV).
