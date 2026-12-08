# U10a — Plans and limits: tables, seed, functions, trial and lapse job

**Goal:** the database answers every plan limit and feature gate from data, so a price or plan change is a data change (U10 goal, PR-BR-01–03). New workspaces start a 14-day trial, and a daily job moves expired trials to Free and tells the Owner. First of two prompts; U10b adds the TypeScript API (`can`, `remaining`, `assertWithinLimit`), banners, Settings › Plan, the plan-name check in CI and `pnpm admin:set-plan`.

**Read first:** mvp-plan unit U10, §1.7 A-10, §2.6, §2.10, §2.19 item 4, §3.1, §3.2, §5.3. Pricing `docs/product/pricing-and-entitlements.md` §3, §4, §4.1, §5, §6.1, §6.3, §7. Migration `20261203164300_u06_identity_data.sql` (`create_workspace`, `accept_invitation`, role helpers), `lib/jobs/sweep-rate-limits.ts` and `send-email.ts`, `emails/`, `modules/identity/application/create-workspace.ts`, `tests/rls/{helpers,_template}.test.ts`, `tests/fixtures/factories.ts`. Skills: `supabase`, `supabase-postgres-best-practices`, `new-migration`.

**Founder decisions this rests on (2026-12-08):** keep a permanent Free plan (PR-Q-2). The draft prices, seat counts and founding-member offer (PR-Q-1, -3, -4) are seeded as data and can change without code (A-10).

**Starting point:** no plan data. `accept_invitation` has no seat check (ID-03 says "from U10"). The sidebar's feature check allows everything (U09a). No `clients`, `files` or custom-field tables yet.

**Build:**
- **One migration `u10_entitlements`:**
  - **Catalogue (global, no `workspace_id`; see the question below):** in schema `private`, unreachable through the API, like `private.reserved_handles`.
    - `features`: `key text primary key` (check: lowercase, dots and underscores), `kind text` (`flag` / `limit`), `unit text` (`count` / `gb`, null for flags), `description`.
    - `plans`: `id`, `key text unique` (`free`, `solo`, `studio`, `agency`; for data and analytics only, never compared in code), `name`, `sort_order`, `trial_for_kind workspace_kind null unique` (Solo → freelancer, Studio → business: which plan a new workspace trials, EN-01), `is_fallback boolean` (partial unique: exactly one, Free: where a lapsed workspace goes, EN-02).
    - `plan_versions`: `id`, `plan_id`, `version int`, `monthly_price_paise bigint not null`, `annual_price_paise bigint null` (yearly total), `is_current boolean` (partial unique: one current per plan), `created_at`. Seeded version 1 at pricing §3 (Free ₹0 / —; Solo ₹499 / ₹4,788; Studio ₹1,999 / ₹19,188; Agency ₹5,999 / ₹57,588). Once a subscription uses a version, a trigger refuses changes to its prices (PR-BR-06); a price change is a new version.
    - `plan_features`: `(plan_version_id, feature_key)` primary key, `enabled boolean not null`, `limit_value bigint null` (null = unlimited; only for `limit` features). Feature values *may* change on a live version (PR-BR-06: "a new feature can be switched on"; U10-AC-01).
  - **Seed:** every feature key in pricing §4, with Free / Solo / Studio / Agency values as the table says: `clients.active_limit` 2 / ∞ / ∞ / ∞, `seats.included` 1 / 1 / 5 / 15, `storage.gb` 1 / 10 / 50 / 150, `custom_fields.limit` Agency only (A-10), flags as ticked. Post-MVP keys (`integrations.razorpay`, `integrations.tally`, `forms.limit`, `portfolio`, `integrations.google`, `chat.team`, `integrations.slack`, `workload`, `ai.credits`, `notify.whatsapp`) and the §2.19 item 4 keys (`marketplace`, `marketplace.fee_rate`, `deals`) are seeded and switched off on every plan.
  - **Tenant tables (public, `workspace_id`, RLS on, deny by default):**
    - `subscriptions`: `id`, `workspace_id`, `plan_version_id`, `status text` (`trialing`, `active`, `past_due`, `free`; check), `trial_ends_at`, `current_period_start`, `current_period_end`, `founding_member boolean default false`, `started_at`, `ended_at`, `created_at`, `updated_at`. Partial unique: one open row (`ended_at is null`) per workspace. Rows are history: a plan change ends the open row and inserts a new one.
    - `addons`: `id`, `workspace_id`, `feature_key`, `quantity bigint > 0`, `starts_at`, `expires_at null`, `source text` (`purchase` / `grant`), `created_at`. Limit features only.
    - `entitlement_overrides`: `id`, `workspace_id`, `feature_key`, `enabled boolean null`, `limit_value bigint null`, `reason text not null`, `expires_at null`, `created_by`, `created_at`. Unique `(workspace_id, feature_key)`.
    - Policies: Owner and Admin read their workspace's rows; Member, client, outsider and anon read nothing. Nobody writes through the API: rows are written by the trial trigger, the lapse function and the secret-key client (the admin script in U10b, Razorpay webhooks in U46).
  - **`private.entitlement(ws, key) → (enabled boolean, limit_value bigint)`**, the one place the rule lives (PR-BR-01, -02): from the open subscription's plan version; then add-ons active now add their quantity to a finite limit; then an unexpired override replaces whichever of `enabled` / `limit_value` it sets. Unknown key → `22023`. No open subscription → the fallback plan's values.
  - **`private.usage(ws, key) → bigint`**, counted live (EN-03): `seats.included` = staff memberships (owner, admin, member) + pending, unexpired member invites. `clients.active_limit`, `storage.gb` (in bytes) and `custom_fields.limit` return 0 until U13, U34 and U42 replace the function with their counts; the migration comments name them. Flags and keys without a counter → `22023`.
  - **`public.workspace_entitlements(p_workspace_id) → table (key, kind, unit, enabled, limit_value, used)`**: `security definer`, any staff of the workspace (`is_staff`), else `42501`; clients get nothing (PR-BR-05: clients are never gated). This is what U10b's `can()` and the plan page call once per request. No plan name or price in it.
  - **Trial trigger (EN-01):** `after insert on workspaces` → open `trialing` subscription on the current version of the plan whose `trial_for_kind` matches, `trial_ends_at = now() + 14 days`. Backfill: every existing DEV workspace without a subscription gets a trial starting at migration time (adds rows, changes no existing data).
  - **`public.lapse_expired_trials(p_now timestamptz default now()) → table (workspace_id, owner_user_id, moved_to_plan_key, plan_name)`**: `service_role` only. Locks due rows (`for update skip locked`), ends each `trialing` row past `trial_ends_at`, opens a `free` row on the fallback plan's current version, writes `write_audit_system` (`subscription.lapsed`), all in one transaction. Running it twice moves nothing twice.
  - **Seat check in `accept_invitation` (ID-03):** for member invites, refuse with `53400` when staff memberships (not counting this invite) have reached the effective `seats.included`. A repeat accept still returns the existing membership. Client invites are never checked.
  - Error codes: not signed in `28000`, not allowed `42501`, bad argument `22023`, limit reached `53400`.
- **`pnpm db:types`** after `supabase db push`.
- **Lapse job `lib/jobs/lapse-trials.ts`:** daily Inngest cron (`TZ=Asia/Kolkata 0 2 * * *`), registered in `lib/jobs/functions.ts`. Calls `lapse_expired_trials` with the secret-key client (jobs are a named trusted flow, §2.6), then per workspace: sends the Owner the `trial-ended` email through the existing `email/send` event and tracks `trial_ended` with `moved_to` (the plan key from the function, not a literal). One step per workspace, so a failed email retries without re-running the lapse.
- **Email `emails/trial-ended.tsx`:** plain, sentence case: "Your trial has ended", the workspace name, "You're now on {plan name}. Your data is safe; anything over its limits is read-only until you upgrade.", a button to the workspace. Plan name comes from the function's result.
- **`trial_started`:** tracked in `createWorkspace` (identity) right after `workspace_created`, with `plan` (key) and `trial_ends_at` read back from the new subscription through a small identity-free data read in a new `modules/entitlements/data/subscriptions.ts`, exported from `modules/entitlements/server.ts`. That's the whole module in this prompt.
- **Fixtures:** `setTestPlan(workspaceId, planKey, { status?, trialEndsAt? })`, `addTestAddon(...)`, `addTestOverride(...)` in `tests/fixtures/factories.ts` (secret-key client, `workspace_id` set).

**Rules to enforce:** PR-BR-01, -02, -03 (database side), -05, -06; EN-01, EN-02 (move and notify; read-only enforcement is per module), EN-03; ID-03.

**Hard constraints:** rule 1 (RLS on tenant tables in this migration, §5.3 tests; catalogue exception below). Rule 2 (secret key only in the job and fixtures; every query sets `workspace_id`). Rule 3 (prices in paise). Rule 6 (new migration). Rule 9 (gates by feature key; plan identity only through `trial_for_kind` and `is_fallback`). Rules 7, 8, 11.

**Question before building (answered 2026-12-08: approved):** hard rule 1 says every table has `workspace_id`. `features`, `plans`, `plan_versions` and `plan_features` are global catalogue data, the same for every workspace. **Recommended:** put them in schema `private` with no `workspace_id` and no API access, reached only through the functions above, and record them as the fourth exception (CLAUDE.md rule 1, mvp-plan §3.1), as with `private.reserved_handles`. The alternative, public tables readable by everyone, adds policies for no gain.

**Deviations from the plan:**
- **"Unit: effective entitlement = plan + add-ons + overrides" becomes a database test.** The rule lives once, in `private.entitlement` (rule 4, PR-BR-02); a TypeScript copy would be a second place. The plan's U10 test line is updated.
- **Override replaces, add-ons add.** The pricing doc doesn't say how they combine; an override sets the value support means, an add-on adds what was bought.
- **The Studio cap of 10 seats (PR-Q-4) isn't enforced here**: it limits add-on purchases (U46).

**Not in this prompt:** TypeScript `can` / `remaining` / `assertWithinLimit`, `LIMIT_REACHED` mapping, `LimitBanner`, `UpgradePrompt`, `ReadOnlyBanner`, Settings › Plan, the sidebar feature check, the plan-name CI check (U10-AC-04), `pnpm admin:set-plan` (all U10b). Usage counters for active clients, storage and custom fields (U13, U34, U42). Choosing who keeps a seat after a downgrade, grace periods, Razorpay, add-on purchases (U46). `trial_ending` notice (notifications unit). Metered reserve/release (PR-BR-04; AI and WhatsApp are post-MVP).

**Acceptance:** U10-AC-01, U10-AC-02, U10-AC-03 (database and job). U10-AC-04 is U10b.

**Tests to write and run:**
- `tests/rls/entitlements-tables.test.ts`: §5.3 matrix (anon, outsider, owner, admin, member, client) on `subscriptions`, `addons`, `entitlement_overrides`: Owner and Admin read, others none, nobody inserts, updates or deletes. The catalogue isn't reachable through the API at all.
- `tests/rls/entitlement.test.ts`: values per plan for a flag, a limit and an unlimited limit; add-on adds, expired add-on doesn't; override replaces until `expires_at`, then not (U10-AC-02); changing a `plan_features` row changes the answer (U10-AC-01); unknown key refused; `workspace_entitlements` works for staff, refused for client, outsider and anon; seats usage counts staff and pending member invites, not clients or expired invites; a used plan version's price can't change.
- `tests/rls/trial.test.ts`: a new Freelancer workspace trials Solo and a Business workspace Studio, 14 days; `lapse_expired_trials` moves a due trial to Free, leaves a running trial and a paid one alone, is idempotent, writes the audit row, and only `service_role` can call it.
- `tests/rls/accept-invitation.test.ts` (extend): a member invite at the seat limit is refused with `53400`; a client invite at the limit is accepted; under the limit works as before.
- `lib/jobs/lapse-trials.int.test.ts`: a due trial moves to Free, the Owner's email lands in `tests/.outbox/` (U10-AC-03), `trial_ended` is tracked with `moved_to: "free"`; a second run sends nothing.
- `modules/identity/application/create-workspace.int.test.ts` (extend): `trial_started` is tracked once, with the plan key.
- `emails/index.test.ts` (extend): the new template renders.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens; `pnpm test:e2e` not needed)

**Report back:** files changed · migration added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-08):**
- Migration `20261208022111_u10_entitlements.sql`, on DEV. The catalogue is in `private` as approved; CLAUDE.md rule 1, mvp-plan §3.1 and the `new-migration` skill list it.
- Added beyond the draft, both needed by the tests and U10b: `public.workspace_plan(ws)` (Owner and Admin: plan key and name, status, dates), which `createWorkspace` uses for `trial_started`; `public.set_workspace_plan(ws, plan_key, status, trial_ends_at)` and `public.set_plan_feature(plan_key, feature_key, enabled, limit)`, secret key only. The fixture `setTestPlan` calls `set_workspace_plan`; U10b's `pnpm admin:set-plan` will too.
- Audit actions are `subscription_lapsed` and `subscription_changed` (the audit format is `object_action`, so not `subscription.lapsed`).
- An override's `limit_value` null means "not set", so an override can't make a limit unlimited; support sets a large number instead.
- The job lives in `lib/jobs/` as drafted, not `modules/entitlements/jobs/`: `lib/jobs/functions.ts` can't import modules (lint). It needs nothing from a module.
- The email registry in `emails/index.ts` was typed for one template; it now pairs each template's props and component, so it holds many. New `EmailButton` in `emails/layout.tsx`.
- `modules/entitlements/` has `data/subscriptions.ts` (`readWorkspacePlan`) and `server.ts` only; no `index.ts` until U10b has browser-safe code.
- The existing invite tests put their workspace on Agency: a Business workspace trials Studio (5 seats) and the file adds more members than that.
- While testing, the add-on kind check read `new.limit_value` on `addons` (PL/pgSQL resolves every field in a condition). Fixed in the migration file before it reached `main`, and the same function body applied to DEV, so DEV matches the file.
- Not tested: the price lock on a used plan version (`plan_versions` isn't reachable through the API, by design). The trigger is in the migration.
- Results: typecheck, lint, `pnpm test` (563), `pnpm test:int` (37), `pnpm db:test` (352, DEV) passed. Not run: `pnpm test:e2e` (no screens in this prompt).

