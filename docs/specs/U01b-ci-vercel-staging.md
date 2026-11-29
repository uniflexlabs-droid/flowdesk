# U01b — CI and Vercel (Supabase staging deferred)

**Goal:** every PR runs the full §5.6 check list in GitHub Actions and gets a Vercel preview served from `bom1`. The Supabase staging project is deferred (`STATE.md`, 2026-11-29), so U01 stays *Partly built* with only staging left.

**Read first:** mvp-plan unit U01, §2.1 ("CI and hosting"), §2.2, §5.6, §5.7. ADR-0008. U01a work order ("Not in this prompt" and "Found while building"). Vercel docs on `vercel.json` `regions` and Git deployments. Supabase CLI docs on `db push`, `config push` and `[remotes.<name>]` in `config.toml`.

**Starting point:** U01a gives every script CI needs (`typecheck lint test test:int db:test test:e2e build`). There is no `.github/`, no `vercel.json` and no staging project. `supabase/config.toml` has local values only (`site_url` 127.0.0.1). `.nvmrc` is saved as UTF-16, which `actions/setup-node` can't read.

**Founder steps** (accounts, billing and secrets. I don't create these or read their values):
1. ~~Supabase staging~~: deferred.
2. **Vercel:** project `flowdesk` exists and is connected to the repo (done). Preview env vars from `.env.example`, pointing at **DEV** until staging exists. `NEXT_PUBLIC_SITE_URL` for previews is set as described in the README section this unit adds.
3. **GitHub secrets**, in an environment `dev`: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DEV_PROJECT_REF`, `SUPABASE_DEV_DB_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, the four `TEST_USER_*` values. Names only go in the README; values never enter the repo or this session.

**Build:**
- **`.github/workflows/ci.yml`** (every PR, and pushes to `main`), in the §5.6 order: checkout → pnpm (from `packageManager`) and Node (from `.nvmrc`) with pnpm cache → `pnpm install --frozen-lockfile` → `typecheck` → `lint` → `test` → apply the branch's migrations to DEV (`supabase link` + `supabase db push`, non-interactive) → `db:test` → `test:int` → `build` → Playwright Chromium install → `test:e2e` (all specs for now: only the root smoke exists, so "changed modules" filtering waits until there are modules) → `pnpm audit --audit-level high`. Playwright report uploaded as an artifact on failure. `concurrency` group `dev-database` so two runs never touch DEV at once (ADR-0008). Least-privilege `permissions: contents: read`.
- **`.github/workflows/nightly.yml`:** cron on `main`, full e2e suite at both viewports (the Playwright config already has both projects), same DEV concurrency group.
- Vercel deploys through its Git integration, so no workflow deploys.
- **`vercel.json`:** `{ "regions": ["bom1"] }` and nothing else.
- **`.nvmrc`** rewritten as UTF-8 `26`.
- **README:** a "CI and environments" section: what each workflow does, the secret names, the founder steps above, how to read a failed run.

**Rules to enforce:** §5.6 step order and "a PR can't merge with a failing step" · §2.2: secrets only in Vercel and GitHub environment secrets, never production.

**Hard constraints:** CLAUDE.md rules 6 (no edits to merged migrations), 7, 8 (no `.env*` reads; secrets never echoed in workflow logs, no `set -x`), 11 (no new dependencies: the Supabase CLI and Vercel are set up as tools in CI, not added to `package.json`). Third-party actions pinned to a full commit SHA.

**Not in this prompt:** the Supabase staging project, the merge-to-`main` staging workflow and `supabase config push` (deferred; previews use DEV meanwhile). Release-tag workflow and production (no production project until the beta gate; §5.6 row "Release tag" is recorded as deferred). The smoke journey (sign up → client → invoice → portal) grows as those units land; today's smoke suite is the root spec. Sentry DSN and source maps (beta gate). Supabase preview branches (ADR-0008). Turnstile and Resend SMTP on staging (U07, U05).

**Acceptance:** U01-AC-01 (this PR runs every CI step and passes), U01-AC-04 (the PR's Vercel preview responds with an `x-vercel-id` header containing `bom1` for a function route).

**Tests to write and run:**
- No new test files. The CI run itself is the test: each existing layer (unit, component, lint fixture, `tests/rls/identity.test.ts`, `tests/e2e/smoke/root.spec.ts`) passes inside Actions.
- A deliberate failure check: a throwaway commit with a type error shows the run failing at `typecheck`, then is reverted (manual, recorded in the PR).
- Manual: `curl -I` on the preview's `/auth/login` shows `bom1` in `x-vercel-id`.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e && pnpm build (locally) and the same steps green in GitHub Actions on the PR.

**After merge (needs a separate "go"):** Q-03, protect `main`: PRs only, `ci` required, no force pushes.

**Report back:** files changed · workflow run links and results (passed / failed / not run) · preview URL and `x-vercel-id` · deviations from the plan · follow-ups.

**Deviations from the plan, named:** no Supabase staging project yet; Vercel previews point at DEV, and merge-to-`main` applies no migrations anywhere (§2.2, §5.6 "Merge to `main`" row). No release-tag workflow and no production deploy (no production project yet). "E2E for changed modules" runs the whole suite until modules exist. Vercel deploys via its Git integration, not from Actions.
