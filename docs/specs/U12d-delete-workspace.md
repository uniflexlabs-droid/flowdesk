# U12d — Settings › Data and privacy: delete a workspace

**Goal:** the Owner deletes their workspace after typing its name. From that moment nobody can open it: staff, Admins, clients and invitees alike. The data waits 30 days and is then purged by a job. Fourth of five prompts: U12a–c built the workspace settings, and U12e adds Account (it needs this prompt, because deleting an account deletes the workspace you own alone).

**Read first:**
- mvp-plan unit U12 (Scope: Danger zone; ST-01; U12-AC-05; Analytics `workspace_deleted`) and its *As built* notes; U11 (U11-AC-03); U44 (export, not built yet); §2.6 (secret-key flows); §2.10 (audit).
- `docs/specs/U12b-workspace-business-screens.md` and `U12c-payments-documents-portal.md` (*As built*: `SectionCard`, `settings/_lib/settings-access.ts`, section nav).
- Migrations `u04_database_foundations` (`audit_log` delete only once the workspace row is gone), `u06_identity_data` (`deleted_at`, `purge_after`, the one-Owner indexes, handle guard, `reserved_handles`), `u11_team_invites` (`accept_invitation`, `peek_invitation`), `u12_workspace_settings` (`branding` bucket).
- `lib/jobs/lapse-trials.ts` (cron job pattern), `lib/auth/guards.ts`, `modules/identity/data/landing.ts`.
- `DESIGN.md` and the prototype's `.danger` CSS and its "Data and privacy" section.

**Starting point:**
- `workspaces.deleted_at` and `purge_after` exist (check: `purge_after` only with `deleted_at`). Nothing sets them. The guards, the landing and the settings reads already skip a workspace with `deleted_at`.
- Every table with `workspace_id` cascades from `workspaces`; `audit_log` allows the cascade once the workspace row is deleted.
- An account owns at most one workspace (unique index `workspace_members_one_owned_workspace_per_user`).

**Decisions (founder, 2026-12-27):**
- U12 splits again: **d** delete workspace (this), **e** Account (name, avatar, email, password and Google, other devices, delete account).
- **Deleting ends every membership at once.** The workspace row and its data stay, marked deleted, until the purge. So the workspace can't be reached by anyone, its Owner can start a new workspace or delete their account at once, and there's no self-serve restore in the MVP.

**Build:**
- **Migration `u12_delete_workspace`** (one migration; `new-migration` skill):
  - **`delete_workspace(p_workspace_id uuid, p_confirm_name text)`**, security definer, `authenticated` only. Owner only (`42501` otherwise). Refuses a workspace already deleted and a name that doesn't match `workspaces.name` exactly after trimming (`22023`). In one transaction: takes the workspace's lock, sets `deleted_at = now()` and `purge_after = now() + 30 days`, records the deleter in a new `deleted_by uuid` column (no foreign key, like `audit_log.actor_id`), writes `workspace_deleted` to the audit log with the counts of staff, clients and pending invites, deletes every pending invitation, deletes every `workspace_members` row, and clears `profiles.last_workspace_id` where it points here.
  - **Close the side doors:** `accept_invitation` and `peek_invitation` refuse a deleted workspace (the invitations are gone, but the check stays as a backstop). `private.is_workspace_member` and `private.my_role` return nothing for a deleted workspace, so a membership written by the secret key later still opens nothing. `lapse_expired_trials` skips deleted workspaces.
  - **`purge_deleted_workspaces(p_now timestamptz)`**, security definer, `service_role` only. Deletes up to 50 workspaces whose `purge_after <= p_now` (`for update skip locked`), first adding their current and past handles to `private.reserved_handles` (ST-04: a handle is never handed to another workspace, even after a purge). Returns the purged IDs, so the job can remove their files.
  - §5.3 tests in `tests/rls/delete-workspace.test.ts`: actor matrix (Owner deletes; Admin, Member, client, other workspace and anon can't); wrong or missing name refused; second delete refused. After a delete, the former Owner, an Admin, a Member and a client each read no row from `workspaces`, `workspace_settings`, `workspace_members`, `workspace_payment_details` or `invitations`; `team_members` is empty; a pending invite's token no longer peeks or accepts; the Owner can create a new workspace; the audit entry is written. The purge leaves workspaces whose time hasn't come, removes the rest with their rows and audit entries, and their handles can't be taken by `create_workspace` or `change_workspace_handle`. In `team-invites.test.ts`, U11-AC-03's delete half: after a transfer, the new Owner can delete and the old Owner can't.
  - `pnpm db:types`.
- **Job** `modules/settings/jobs/purge-workspaces.ts`: daily cron (03:30 IST). Calls `purge_deleted_workspaces` through the secret-key client (§2.6), then in its own step per workspace removes the objects under `<workspace_id>/` in `branding` (Storage API; a missing folder is fine). Logs counts. Registered in `lib/jobs/functions.ts` through the module.
- **Use case** `application/delete-workspace.ts` (in `server.ts`): checks Owner, calls `delete_workspace`, fires `workspace_deleted` (workspace kind, member and client counts). Maps `22023` to "Type the workspace name exactly as shown."
- **Page `/settings/data`** "Data and privacy", Owner only (Admins, Members and anyone else get the 404, U12-AC-03). Sub: "Export and delete your workspace's data."
  - **Export** card: "Export everything" and the line "Download your clients, invoices, scopes and files. Coming soon." without a button (U44).
  - **Delete this workspace** card, the prototype's `.danger` treatment with tokens: "Removes {name} with all its clients, invoices and files after 30 days. Nobody can open it in the meantime, clients included." A warning line: "GST law asks you to keep invoices and accounts for six years after the year's annual return. Keep your own copies before you delete." (CGST Act s. 36: 72 months from the annual return's due date.) A field "Type {name} to confirm" and a "Delete workspace" button, enabled only when the field matches (the server checks again). On success: toast "Workspace deleted.", then a redirect through `resolvePostAuthPath` (the next workspace, or `/onboarding` when there's none).
  - `actions.ts` following rule 12.
- **Navigation:** `SETTINGS_SECTIONS` gains "Data and privacy" (`data`, Owner only, last in the group, after Plan). Update the comment there about U12d.

**Rules to enforce:** ST-01 (the page, action and function are Owner only, narrower than the other workspace settings), ST-04 (handles stay reserved after the purge), U12-AC-05.

**Hard constraints:**
- Rule 2: the user-scoped client for the delete; the secret-key client only in the purge job (§2.6), and every query it makes on Storage or tables names the workspace.
- Rule 6: a new migration only; earlier migrations stay as they are, and functions are replaced with `create or replace` in the new one.
- Rules 5, 7, 8, 11 (no new dependency), 12.
- Don't `supabase db push` while another PR with a migration is open (2026-12-21 note). None is open now.
- UI: `DESIGN.md` tokens only (the danger colours are `--bad-ink` and the coral border token), no hard-coded hex, sentence case.

**Assumptions** (followed unless you say otherwise):
- **Type the workspace name** to confirm, as in the prototype, not the handle.
- **Only the Owner sees the page.** When U44 adds export, Admins may need it; U44 widens the section then.
- **Nobody is emailed** about the deletion; the plan doesn't ask for it (follow-up to suggest: tell the team and clients).
- **No restore.** A mistaken delete can be undone by hand within 30 days (clear `deleted_at` and re-add the Owner with the secret key); no script for it now.
- **Subscriptions:** none exist yet (U46). U46 must cancel billing when a workspace is deleted; I'll add that line to U46.
- **The six-year line** is wording for the CA review (A-13) to confirm, like the other GST copy.

**Not in this prompt:**
- U12e: the Account page and deleting an account.
- U44: export. U46: cancelling a subscription on delete. Files in buckets that later units add: each such unit adds its bucket to the purge job.

**Acceptance (this prompt):**
- U12-AC-05: unreachable for every member and client right after the delete (database test and end to end); purged after 30 days (database test with `p_now` 31 days ahead; job integration test).
- U11-AC-03, delete half (database test).
- U12-AC-03 for `/settings/data` (Admin and Member get the 404).

**Tests to write and run:**
- **Unit:** section list (Owner sees Data and privacy; Admin doesn't); the delete schema (name required, trimmed).
- **Component:** the danger card's button stays disabled until the name matches.
- **Database:** as listed under the migration.
- **Integration:** `delete-workspace` in `settings.int.test.ts` (Owner succeeds and lands on the next workspace path; Admin refused; wrong name mapped); `modules/settings/jobs/purge-workspaces.int.test.ts` (purges a due workspace and its `branding` files; leaves one not yet due).
- **End-to-end** (`tests/e2e/settings/delete-workspace.spec.ts`): the Owner deletes with the name typed, lands on `/onboarding`, and the old workspace URL gives the 404; a Member and a client of that workspace, in their own browser contexts, get the 404 on their next load; Admin and Member get the 404 on `/settings/data`; axe; 360 px.

**Size:** about 10 source files (migration, use case, job, schema change, page, actions, danger card component, sections, functions registration, `server.ts`), plus 4 test files and changes to 2.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/settings tests/e2e/team
plus a runtime check of `/settings/data` with `pnpm dev` as Owner, Admin and Member.

**Report back:** files changed · migrations added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

---

**Approved 2026-12-27 (founder, "go").**

**As built (2026-12-27):**
- **As drafted:** migration `u12_delete_workspace` (applied to DEV; no other PR open), `delete_workspace`, `purge_deleted_workspaces`, `workspaces.deleted_by`, `lapse_expired_trials` skipping deleted workspaces, the `deleteWorkspace` use case, the `workspaces-purge` job, `/settings/data` with its action, "Data and privacy" in the section nav (Owner only), U11-AC-03's delete half in `team-invites.test.ts`.
- **Backstop as triggers, not in the role helpers.** Instead of changing `is_workspace_member` and `my_role` (and copying `accept_invitation` and `peek_invitation` whole), two triggers refuse a new `workspace_members` or `invitations` row on a deleted workspace, whoever writes it, the secret key included. With every membership and pending invite gone, that is the same guarantee, and the helpers that every policy calls stay one lookup. `peek_invitation` and `accept_invitation` already answer "unusable" / `P0002` for a deleted invite (tested).
- **Job registration:** `lib/` may not import `modules/` (boundary lint), so module jobs join the platform's in `app/api/inngest/route.ts`; the comment in `lib/jobs/functions.ts` says so. `pnpm test:int` now also runs `modules/*/jobs/**/*.int.test.ts` (`vitest.config.mts`, CLAUDE.md).
- **`workspace_deleted` analytics** carries the workspace kind only; the staff, client and invite counts are in the audit entry.
- **The danger card's field** is inline on the page, as in the prototype, not in a dialog; the button stays disabled until the name matches (trimmed, case-sensitive).
- **The purge's reserved handles** stay in DEV's `private.reserved_handles` after test runs (unique per run; the table isn't reachable through the API, so tests can't remove them).
- **Size:** 7 new source files (migration, use case, job, page, action, 2 components) and 9 changed, plus 4 new test files and 4 changed.
