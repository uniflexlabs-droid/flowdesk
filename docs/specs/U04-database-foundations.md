# U04 — Database foundations and security test harness

**Goal:** the shared database pieces (extensions, audit log, rate limiter) and the tests that keep every later table secure: a check that fails `db:test` when any table has row-level security off, and a copyable §5.3 matrix with real test actors. One prompt.

**Read first:** mvp-plan unit U04, §3.1, §3.2, §5.3, §5.4, §2.6, §2.10 (rate-limited flows on line "Rate limits (Postgres-backed limiter …)"). The existing migration `supabase/migrations/20261125182346_identity_and_workspaces.sql`, `tests/rls/helpers.ts`, `tests/rls/identity.test.ts`, `lib/admin.ts`, `vitest.config.mts`, `.github/workflows/ci.yml`. Skills: `supabase`, `supabase-postgres-best-practices`, `new-migration`.

**Starting point:** schema `private` exists with `set_updated_at()`, `is_workspace_member()`, `shares_workspace_with()`, `handle_new_user()` (Q-02: helpers stay in `private`, not `app`). No `citext` or `pg_trgm` yet. `tests/rls/` signs in two fixed users with the publishable key; nothing uses the secret key in tests. `lib/admin.ts` exists but imports `server-only`, so tests can't import it.

**Build:**
- **One migration `u04_database_foundations`:**
  - Extensions `citext`, `pg_trgm`, `pgcrypto` in schema `extensions` (`create extension if not exists … with schema extensions`).
  - `private.set_updated_at()` is reused, not recreated.
  - **`audit_log`:** `id`, `workspace_id` (cascade), `actor_id uuid` (null for system), `action text` (`object_action`, checked by pattern), `entity_type text`, `entity_id uuid`, `summary jsonb not null default '{}'`, `request_id text`, `created_at`. Index `(workspace_id, created_at desc)`. RLS on, **no policies** (reads arrive in U45). No table grants to `anon` or `authenticated`; `service_role` keeps `select` only. A trigger raises on `update` and `truncate` for everyone, and on `delete` unless the workspace is already gone (the cascade). `actor_id` has no foreign key: the row outlives the person, and `on delete set null` would be an update.
  - **`public.write_audit(workspace_id, action, entity_type, entity_id, summary, request_id)`:** `security definer`, `set search_path = ''`, execute for `authenticated` only. The actor is `auth.uid()`, never a parameter. The caller must be staff in that workspace, otherwise `42501`. *Changed at build (founder, 2026-12-01): in `public`, not `private`, so TypeScript use cases (Q-01) and the tests can call it as the signed-in user. Kept after review (2026-12-02), with two known limits recorded in mvp-plan §2.10: it runs outside the action's transaction, and `entity_id` isn't checked until `assert_entity` (U16).* Validation and the insert sit in `private.insert_audit`. A `public.write_audit_system(...)` twin for `service_role` only (jobs and webhooks, actor null).
  - **`rate_limits`:** `key text primary key` (a SHA-256 hash, never a raw email or IP), `window_start timestamptz`, `hits integer`. RLS on, no policies, no grants except to `service_role`. **No `workspace_id`**: see the decision below.
  - **`public.rate_limit_hit(key, window_seconds, max_hits) → boolean`:** fixed window in one atomic `insert … on conflict do update … returning`. It resets the window when it has expired and returns whether this hit is allowed. Arguments are validated (`window_seconds` 1–86400, `max_hits` ≥ 1). Execute granted to `service_role` only.
  - **`public.tables_without_rls() → setof text`:** lists tables in `public` with security disabled. Execute granted to `service_role` only.
- **`lib/rate-limit.ts`** (`server-only`): `rateLimit(name, subject, { windowSeconds, maxHits })` hashes `name:subject` and calls `rate_limit_hit` through `createAdminClient()`. It returns `Result<void>` with `RATE_LIMITED` when refused. This is a trusted flow named by this unit (§2.6). No caller is wired up yet: the flows that use it arrive in their units.
- **`tests/fixtures/factories.ts`:** its own secret-key client (it can't import the `server-only` `lib/admin.ts`). It refuses to run unless `NEXT_PUBLIC_SUPABASE_URL` equals `TEST_SUPABASE_URL` (§5.4). `createTestUser(role-label)` creates a confirmed user `rls+<runId>-<label>@example.com` with a random password and signs them in. `createTestWorkspace(owner)` goes through `create_workspace` as that user. `addMember(workspace, user, role)` inserts the membership with the admin client (`workspace_id` set). `cleanup()` deletes the run's workspaces and users. Each run has a run ID.
- **`tests/rls/helpers.ts`:** actor helpers on top of the factories: `actors()` → `{ anon, outsider, owner, admin, member }`, plus `expectRead(client, table, filter, expected)` and `expectWriteDenied(client, table, op, row)`. These assert the §5.3 outcome per operation (rows visible, rows changed, error code). The two fixed users and `identity.test.ts` stay as they are.
- **Tests:** `tests/rls/rls-enabled.test.ts`, `tests/rls/rate-limit.test.ts`, `tests/rls/_template.test.ts` (below).
- **Environment and CI:** `.env.test.example` gains `TEST_SUPABASE_URL`. Its comment changes to say the secret key comes from `.env.local` for DEV only. `ci.yml` passes `SUPABASE_SECRET_KEY` (from secret `SUPABASE_DEV_SECRET_KEY`) and `TEST_SUPABASE_URL` to the `db:test` step. **Founder action:** add those two secrets to the GitHub environment `dev` and make sure `.env.local` has the DEV `SUPABASE_SECRET_KEY`.
- `pnpm db:types` after the push.

**Rules to enforce:** §3.2 (security definer helpers with `search_path = ''`, callers' roles checked inside, clear error codes; RLS in the creating migration). §2.10 (no raw emails or IPs stored: rate-limit keys are hashed). Audit rows are append-only.

**Hard constraints:** rule 1 (RLS on both tables in this migration, deny by default; `rate_limits` exception below). Rule 2 (admin client only in `lib/rate-limit.ts` and test fixtures, and every admin query in the factories sets `workspace_id`). Rule 6 (new migration only; the identity migration is on `main`). Rule 7, rule 8 (the factories never print passwords or keys), rule 11 (no new dependency).

**Decided (founder, 2026-12-01): `rate_limits` has no `workspace_id`.** Rate limits run before anyone has a workspace (sign-in links, password resets, public form posts), so the key isn't tied to a tenant. Hard rule 1 names `profiles` as the only exception. **Recommendation:** record `rate_limits` as a second exception. It has RLS on, no policies, no grants to `anon` or `authenticated`, it's reachable only through `rate_limit_hit` by `service_role`, and its keys are hashed. The alternative, a nullable `workspace_id`, would put a column on the table that most rows leave empty, and still break the rule's "not null". To be recorded in CLAUDE.md rule 1, STATE.md and §3.1.

**Deviations from the plan (to confirm with the work order):**
- **A second migration, `u04_audit_log_guard_check`** (added after review): `public.audit_log_guard_check(id)`, secret key only, tries an update and a delete as the table owner and undoes them, so `db:test` proves the append-only trigger itself and not only the missing grants.
- **Schema `private`, not `app`** (Q-02, founder 2026-11-30). §3.2 and U04 are updated to say `private`.
- **`set_updated_at` already exists**, so it's not created again.
- **`assert_entity` is deferred** to the first unit with a polymorphic link (§2.19 item 7). Nothing it could check exists yet, and a version that accepts no entity types would be scaffolding. U04's scope line and that unit's scope are updated to say so.
- **Callable functions sit in `public`, restricted by grant.** The API only reaches `public`, so `rate_limit_hit` and `tables_without_rls` (`service_role`) and `write_audit` (`authenticated`, staff checked inside) live there. Only `private.insert_audit` and the trigger function stay in `private`.
- **Actors are limited to anon, outsider, owner, admin and member.** "Member on/not on the project" arrives with projects (U17), and "client A/B" with clients and client memberships (U13). The helpers are written so those actors slot in.

**Not in this prompt:** `assert_entity` (above). Reading the audit log and the Activity page (U45). Wiring rate limits into sign-in, reset, invites and public pages (U07, U08, U14, …). A sweep job for expired `rate_limits` rows (U05 brings Inngest; recorded as a follow-up). The Meraki demo workspace script (§5.4; exploration only). Workspace fields, invitations and the guards (U06). Any UI.

**Acceptance:** U04-AC-01, U04-AC-02, U04-AC-03.

**Tests to write and run (database, `tests/rls/`):**
- `rls-enabled.test.ts`: `tables_without_rls()` through the admin client returns an empty list (U04-AC-01). Calling it as `anon` and as a signed-in user is refused. **Proof that it bites:** once by hand on DEV through `supabase db query --linked`, in a `do` block that raises at the end so everything rolls back. DEV's `ensure_rls` event trigger switches RLS on for every new table, so the probe also switches it off before calling the check. Output goes in the report. No migration, nothing persists.
- `rate-limit.test.ts`: with a run-unique key, `max_hits = 3` allows three and refuses the fourth. A 1-second window allows again after it expires. Two keys don't interfere. Bad arguments are refused. `anon` and signed-in users can't call it (U04-AC-02).
- `_template.test.ts`: the §5.3 pattern file, with a header explaining how to copy it per table, applied to `audit_log`. Every actor (anon, outsider, owner, admin, member) is denied select, insert, update and delete, including the Owner (U04-AC-03). A row written through `write_audit` by a staff member exists (checked with the admin client). `write_audit` from an outsider is refused, and the actor recorded is the caller, not a passed ID. An admin-client `update` or `delete` on an audit row is refused (`service_role` has no such grant; the trigger itself is proven by a rolled-back probe as the table owner). Deleting the test workspace removes its audit rows (cascade).
- Unit: `lib/rate-limit.test.ts`. The key is hashed (no raw subject reaches the RPC), and a refused hit maps to `RATE_LIMITED` (RPC mocked).

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens; `pnpm test:e2e` not needed. CI runs on the PR once the two secrets exist)

**Report back:** files changed · migration added · test results (passed / failed / not run) · the rolled-back probe output · deviations from the plan · follow-ups.
