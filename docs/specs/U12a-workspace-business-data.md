# U12a — Workspace, business and tax settings: data, rules, use cases

**Goal:** the database and server code behind Settings › Workspace and Settings › Business and tax. That covers name, handle change with redirects from the old handle, logo, brand colour, time zone, working hours, Freelancer → Business conversion, and the studio's legal, address and GST details. Everything is checked on the server. U12b builds the screens on top.

**Why split U12 into four prompts:** the plan's prompt *a* (workspace, business and tax) comes to about 30 files: a migration, a new module, a storage bucket, two pages, a settings layout and navigation, forms, a logo uploader and an unsaved-changes guard. That is well over the ~20-file limit (build-slice §3). It splits cleanly, as U11 did, into data and use cases (this prompt) and screens (U12b). The plan's *b* (payments, documents, portal defaults) becomes **U12c**, and its *c* (account and danger zone) becomes **U12d**. Recorded in `STATE.md` once approved.

**Read first:**
- mvp-plan unit U12, §2.6, §2.8–§2.10 (`Result`, error codes, audit), §2.15, §2.16, §3.1–§3.2, §3.5, §5.3.
- PG-01 §5 Step 3 (fields deferred to Settings; "Freelancers can switch to Business later").
- Pricing §3 and §6 (trials by workspace type, Free for both).
- `docs/specs/U06a-identity-data.md` (handles, `workspace_handle_history`, `workspaces_handle_guard`).
- `docs/specs/U10a-entitlements-data.md` (subscriptions, `trial_for_kind`, the entitlement functions).
- `docs/specs/U11a-team-invites-data.md` (*As built*: the trusted-function pattern, error codes).
- `lib/validators.ts` (GSTIN, PAN, PIN), `lib/auth/guards.ts` (`loadMembership`, `requireAccess`), `proxy.ts`, `lib/rate-limit.ts`, `lib/analytics.ts`.
- The `supabase`, `supabase-postgres-best-practices` and `new-migration` skills, and Supabase Storage access control.

**Starting point:**
- `workspaces` already has `name` (2–60), `handle`, `kind`, `time_zone` (default `Asia/Kolkata`), `deleted_at` and `purge_after`. `authenticated` has `select` only.
- `workspace_handle_history` exists and nothing writes to it yet. `workspaces_handle_guard` already refuses reserved handles and other workspaces' old handles.
- `loadMembership` already returns `moved` for an old handle. `requireAccess` then redirects to the workspace root, so a deep link loses its path.
- `lib/validators.ts` has `isValidGstin`, `gstinStateCode`, `gstinMatchesPan`, PAN, PIN and `GST_STATE_CODES` (01–38 and 97).
- There is no `workspace_settings` table, no `india_states` table and no storage bucket. The `branding.portal` feature key exists (U10).

**Build:**
- **Migration `u12_workspace_settings`** (one; `new-migration` skill):
  - **`india_states`** (`code` text primary key, two digits; `name`; `is_union_territory`). It is seeded with the GST state and UT codes that `GST_STATE_CODES` accepts, with current names. 25 stays for old GSTINs, but it is flagged `selectable = false` so the state picker doesn't offer it. Read-only for `authenticated`, with no writes. It is global seed data with no `workspace_id`: the **fifth recorded exception** to hard rule 1. It lives in `public` so `clients.state_code` (U13) can reference it and the state picker can read it. RLS is on, with a read-all policy for `authenticated` only.
  - **`workspace_settings`**: one row per workspace, `workspace_id` primary key referencing `workspaces` on delete cascade. Columns for this prompt only (U12c adds payment and document columns in its own migration):
    - `legal_name` (≤ 200).
    - `address_line1` and `address_line2` (≤ 200 each), `city` (≤ 100).
    - `state_code` (references `india_states`), `pin_code` (PIN format).
    - `gst_registered` (default false), `gstin`, `pan`.
    - `default_sac_code` (6 digits starting `99`), `default_gst_rate_bp` (default 1800).
    - `logo_path`, `brand_color`.
    - `working_days` (`smallint[]`, ISO weekday 1–7, default Mon–Sat `{1,2,3,4,5,6}`), `work_starts_at` (`time`, default 10:00), `work_ends_at` (`time`, default 19:00).
    - `created_at`, `updated_at`.
  - **Checks on `workspace_settings`** (the database is the last line; `domain/` holds the same rules for messages):
    - Registered means a GSTIN is set; not registered means there is no GSTIN.
    - The GSTIN passes `private.is_valid_gstin` (format and check character, the same algorithm as `lib/validators.ts`). Its first two digits equal `state_code` (ST-02).
    - When both are set, the PAN matches the GSTIN's characters 3–12.
    - The PAN and PIN formats are valid.
    - `default_gst_rate_bp` is in the allowed list.
    - `logo_path` starts with `<workspace_id>/branding/`.
    - `brand_color` is one of the preset keys.
    - Working days are non-empty and within 1–7, and the start is before the end.
  - **The row is created with the workspace:** an `after insert` trigger on `workspaces`, like `start_trial`. A backfill gives existing DEV workspaces their row.
  - **RLS on `workspace_settings`:** select for staff of the workspace, because working hours feed task time (A-04, U19) and Members need them. Update for Owner and Admin only (ST-01), through a column-level `update` grant on the editable columns. There is no insert or delete for `authenticated`. A `before update` trigger refuses a `brand_color` change unless the workspace has `branding.portal`, using U10's SQL entitlement function (rule 9). Clients get nothing.
  - **Trusted functions** (`security definer`, `search_path = ''`, granted to `authenticated` only):
    - `update_workspace(p_workspace_id, p_name, p_time_zone)`: Owner or Admin. Name 2–60. The time zone must appear in `pg_timezone_names`.
    - `change_workspace_handle(p_workspace_id, p_handle)` → the new handle. Owner or Admin. It keeps the old handle in `workspace_handle_history` (ST-04). Moving back to one of the workspace's own old handles takes it out of the history. Reserved handles raise `22023`; taken handles (current or past, anywhere) raise `23505` (the existing guard, plus a clear error first). The handle format is the same as `generate_handle`'s output. It writes its audit row in the same transaction.
    - `convert_to_business(p_workspace_id)`: Owner only. Freelancer only; a Business workspace gives `22023`. It sets `kind = 'business'`, applies the plan rule in *Question before building*, and writes its audit row in the same transaction (ST-05: one way, so there is no reverse function).
  - **Storage bucket `branding`:** public read, 2 MB limit, PNG, JPEG or WebP only. No SVG, which can carry script. Insert, update and delete are allowed only to Owner and Admin, and only under `<workspace_id>/branding/` (policies on `storage.objects` using `storage.foldername`). See *Assumptions* for why public.
- **`modules/settings/`** (new module, about 12 files):
  - **`domain/business.ts`:** `businessDetailsComplete(settings)` (legal name, address line 1, city, state, PIN, and GSTIN when registered; this is the U12b checklist done check and IV-02's "what's missing" later). It also has `GST_RATES_BP`, the allowed default rates.
  - **`domain/working-hours.ts`:** `DEFAULT_WORKING_HOURS`, the rule checks, and `formatWorkingHours` → "Mon–Sat, 10:00–19:00".
  - **`domain/handle.ts`:** `oldHandlePath(path, oldHandle, newHandle)`, which swaps the handle segment of a `/w/<handle>/…` path and keeps the rest and the query. It returns null for anything else.
  - **`domain/branding.ts`:** `BRAND_COLORS`, preset keys that map to the design tokens, so feature code has no hex values.
  - **`schemas.ts`:**
    - `workspaceSchema` (name, time zone, working days, start, end).
    - `handleSchema`.
    - `businessSchema`:
      - legal name, address, city, state, PIN, registered, GSTIN, PAN, SAC, rate;
      - GSTIN through `gstinSchema`, plus a refine for ST-02 with the message "This GSTIN is for <state name>. Pick that state or check the number.";
      - PAN must match the GSTIN.
    - `brandColorSchema`.
    - `logoUploadSchema` (type and size).
  - **`data/settings.ts`:** reads and updates with the user-scoped client, plus the function calls.
  - **`application/`:**
    - `load-settings.ts`: the workspace (name, handle, kind, time zone) and its settings row, the states list, and `can("branding.portal")`.
    - `update-workspace.ts`: name, time zone and working hours.
    - `change-handle.ts`: rate limited to 5 changes per workspace per day, because every change reserves its old handle for good.
    - `update-business.ts`.
    - `update-brand-color.ts`: `assertWithinLimit`-style feature check, then the update.
    - `logo.ts`: `createLogoUpload` (role check, then a signed upload URL for `<workspace_id>/branding/<random>.<ext>`), `saveLogo(path)` (sets `logo_path` and deletes the previous file), `removeLogo`.
    - `convert-to-business.ts`.
  - Errors map to `Result` codes: `42501` → FORBIDDEN; `23505` → CONFLICT "This handle is taken"; `22023` → VALIDATION with the field's message; a check-constraint violation (`23514`) → VALIDATION.
  - `server.ts` exports the use cases; `index.ts` exports the domain and schemas.
- **Old links keep their path (U12-AC-02):**
  - `proxy.ts` puts the request path on the forwarded request headers, as it does the request ID (`x-flowdesk-path`).
  - When `loadMembership` says `moved`, `requireAccess` redirects to `oldHandlePath(path, old, new)`, so `/w/old/settings/team?invite=1` goes to `/w/new/settings/team?invite=1`.
  - If there is no usable path header, it falls back to the workspace root, as today.
- **Analytics:** `settings_updated` (section: `workspace`, `handle`, `branding`, `business`) and `workspace_converted`. IDs only; no GSTIN, PAN or names.
- **`pnpm db:types`** after the migration.

**Rules to enforce:** ST-01, ST-02, ST-04, ST-05 (conversion is one way; the review default is in *Deviations*). ST-03 waits for U12c (prefixes and payment terms).

**Hard constraints:**
- **Rule 1:** `workspace_settings` has `workspace_id` and RLS that denies by default in the same migration. `india_states` is a recorded exception.
- **Rule 2:** the user-scoped client everywhere. That includes the signed upload URL, which the storage policies check. The secret key is used only in test fixtures.
- **Rule 4:** GSTIN, state and completeness rules live once in `domain/` (TypeScript) and once as database checks for defence. The browser never decides.
- **Rule 5:** `modules/settings` imports `entitlements` and `identity` through their `index.ts` and `server.ts` only.
- **Rule 6:** a new migration only.
- **Rule 9:** brand colour is gated by `branding.portal` in the use case and in the database.
- **Rules 7, 8, 11:** no new dependency. Uploads go through supabase-js signed upload URLs; progress in U12b uses `XMLHttpRequest`.

**Question before building:** see the end of this file.

**Assumptions** (followed unless you say otherwise):
- **Display name is the workspace name.** The plan lists "name" under Workspace and "display name" under Business; the prototype has one "Business name" field, used everywhere, and a "Legal name" field printed on invoices. So there is no `display_name` column. Documents use `legal_name`, and everything else uses `workspaces.name`.
- **The logo bucket is public.** Logos go on PDFs, emails and the portal, where signed URLs would expire. A logo isn't secret, and each file name is random. Only `branding/` sits in this bucket; private files (U34) get their own private bucket.
- **Brand colour is a preset** of about 8 keys mapped to design tokens, not a free hex value. This keeps contrast safe and hex out of feature code. The portal applies it in U14.
- **Default GST rates offered:** 0%, 5%, 18% and 40% (the slabs since September 2025). The default is 18%, as the plan says. **The CA confirms the list** (A-13). Changing it is one constant and one check.
- **Default SAC code** has no default value. The field hint suggests 998391 (specialty design services).
- **Handle change is allowed to Owner and Admin** (ST-01: workspace settings are Owner and Admin).

**Deviations from the plan:**
- **U12 has four prompts, not three** (see *Why split*).
- **ST-05's "review required by default"**: there are no tasks or projects until U17 and U19. Instead of storing a flag now, U17 sets a project's review default from `workspaces.kind`. A converted workspace gets review-required on its new projects from then on. If you'd rather have it as a setting, it becomes a `workspace_settings` column in U17.
- **PAN must match the GSTIN** when both are given. This isn't in the plan; it uses the existing `gstinMatchesPan` and catches typos before invoices go out.

**Not in this prompt:**
- **U12b:** the Settings layout and navigation, the `/settings` index, the Workspace and Business pages, the logo uploader with progress, the unsaved-changes guard, the Settings sidebar item going live, the "Add business details" checklist item and its done check, and U11b's Freelancer empty state linking to the conversion setting.
- **U12c:** payments, document series and terms, and portal defaults.
- **U12d:** account settings and the danger zone (delete workspace, U12-AC-05, and U11-AC-03's delete half).
- **Later:** portal theming with the logo and colour (U14); documents using the legal name, address and GSTIN (U22 and U27).

**Acceptance (this prompt):**
- **U12-AC-01:** the database and schemas refuse a bad check character or a GSTIN for another state, with the message.
- **U12-AC-02:** after a handle change, the old handle's deep link redirects to the same path under the new handle (integration level; U12b adds the end-to-end test).
- **U12-AC-03:** database half; a Member's update or function call is refused. U12b covers the 404.

**Tests to write and run:**
- **Unit:**
  - `modules/settings/schemas.test.ts`: GSTIN check character, a GSTIN for another state, PAN mismatch, PIN, SAC, rate list, working hours (empty days, start after end), handle format.
  - `domain/*.test.ts`: `businessDetailsComplete`, `oldHandlePath` (query kept, non-`/w/` paths refused, encoded handles), `formatWorkingHours`.
- **Database** `tests/rls/workspace-settings.test.ts` (actors: Owner, Admin, Member, Client, other workspace, anon):
  - A new workspace gets its settings row with the defaults.
  - Staff read the row; clients, other workspaces and anon can't.
  - Owner and Admin can update; a Member can't (U12-AC-03).
  - Nobody can insert or delete, or update `workspace_id`.
  - The GSTIN and state check, the check character, and registered without a GSTIN are refused (U12-AC-01).
  - Brand colour is refused without `branding.portal` (plan override fixture) and allowed with it.
  - `india_states` is readable and not writable.
  - `update_workspace`: role check and bad time zone.
  - `change_workspace_handle`: the old handle goes to the history; another workspace can't take it; a reserved handle is refused; moving back to its own old handle works; a Member is refused.
  - `convert_to_business`: Owner only, one way, and the plan rule below. A second call is refused.
  - Storage: a manager uploads under their own `branding/` folder; a Member and another workspace can't; a path outside `branding/` is refused.
- **Integration** `modules/settings/application/settings.int.test.ts`:
  - Each use case's happy path and its error mapping (FORBIDDEN, CONFLICT, VALIDATION).
  - The handle-change rate limit returns RATE_LIMITED.
  - Replacing the logo deletes the old file.
  - `loadMembership` plus `oldHandlePath` give the new path for an old one (U12-AC-02).
  - `settings_updated` and `workspace_converted` are tracked.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens in this prompt, so no end-to-end tests; U12b runs them)

**Report back:** files changed · migration added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

---

**Question before building:** what happens to the plan when a Freelancer workspace converts to Business?

Every workspace trials its type's paid plan (pricing §6: Solo for Freelancer, Studio for Business). Solo has one seat, so a converted workspace left on Solo couldn't invite anyone, and the team page would show a full seat note straight away.

**Recommended:**
- **Trialing (Solo trial):** move the trial to the Business trial plan (Studio), keeping the same `trial_ends_at`, so converting doesn't extend the trial.
- **Free:** stay on Free, which works for both types.
- **Paid Solo** (only possible today through `pnpm admin:set-plan`): stay on Solo and show "Contact us to move to a Business plan" until U46 handles plan changes.

The conversion function does this in its transaction, reading `trial_for_kind` rather than plan names (rule 9), and writes a subscription audit row.

The alternative is to leave the plan untouched and let the Owner sort it out. That's simpler, but a converted trial would be stuck at one seat.

**Answered 2026-12-20 (founder, "go"):** the recommended plan rule for conversion, and the four-prompt split.

**As built (2026-12-21):**
- **Migration `20261220181741_u12_workspace_settings`** on DEV, as drafted. Helpers in `private`: `is_valid_gstin` (the same mod-36 check as `lib/validators.ts`), `branding_workspace_id` (the workspace a `branding` path belongs to, or null), `create_workspace_settings` (trigger), `workspace_settings_brand_guard` (trigger, `53400`). Audit actions: `workspace_handle_changed`, `workspace_converted`, and `subscription_changed` when a trial moves. `update_workspace` writes no audit row: a rename isn't a sensitive action (§2.10).
- **Fixed while testing:** the logo-path check used `=`, so a path outside `branding/` gave null, and a null check passes. It now uses `is not distinct from`. The migration file has the fix, and the same `alter table` was run on DEV, because DEV had already applied the first version. The migration isn't on `main`, so editing it was allowed.
- **The path swap lives in `lib/auth/handle-path.ts`**, not `modules/settings/domain/handle.ts`: `lib/` may not import from `modules/`, and the guards need it. `proxy.ts` always overwrites `x-flowdesk-path`, so a browser can't choose where the redirect goes.
- **The state list is also a constant** (`modules/settings/domain/states.ts`), so the picker and the GSTIN message ("This GSTIN is for Karnataka…") need no database read. A database test keeps it equal to `india_states`, and a unit test keeps it equal to `GST_STATE_CODES`.
- **`updateWorkspace` makes two calls** (the function for name and time zone, then the settings row for working hours), not one transaction. If the second fails, the name is saved and the use case returns the error; saving again finishes it.
- **Logos:** `createLogoUpload` returns a signed upload URL for a fresh random path; `saveLogo` checks that the file exists and is in this workspace's folder, then deletes the logo it replaces. A file that fails to delete is logged and left behind, because nothing points at it any more.
- **No `docs/domains/settings.md`:** the repo has no `docs/domains/` folder yet. The rules are in the plan's U12 *As built* note.
- **Follow-up for U12c (Q-10):** `workspace_settings` is readable by all staff. Bank details shouldn't be, so they need a manager-only table or column grants.
- Results: see `docs/STATE.md`, last verified state.
