# U12e — Settings › Account: profile and sign-in

**Goal:** each person manages their own account from Settings: name, photo, email, password, Google, and signing out other devices. Fifth prompt of U12. Deleting an account is **U12f** (proposed split below), the last one.

**Read first:**
- mvp-plan unit U12 (Scope: Account; ST-01 "Account settings are the user's own"; Analytics `settings_updated`) and its *As built* notes; §2.6 (data access and auth).
- PG-01 §3 (account linking rule: one email = one account, unverified emails never linked), SU-BR-02; PG-02 SI-BR-09 ("Sign out of all devices" lives in Settings › Account).
- `docs/specs/U12b-workspace-business-screens.md` (`SectionCard`, section nav, unsaved-changes guard), `U12a-workspace-business-data.md` (logo upload through a signed upload URL, `branding` bucket policies).
- `app/auth/actions.ts` (`updatePassword` already signs out other sessions), `app/auth/confirm/route.ts` (already handles `email_change` with the `email-changed` notice), `app/auth/_components/google-button.tsx`, `password-field.tsx`.
- Migrations `identity_and_workspaces` (`profiles`: update grant on `full_name`, `avatar_url`) and `u12_workspace_settings` (bucket pattern).
- `DESIGN.md`, and the prototype's Settings › Profile and Security tabs (CSS values only).

**Starting point:**
- `profiles.full_name` and `avatar_url` exist; the user may update both on their own row. Co-members and their clients can already read them.
- `/settings` sends Members to the 404 (`settingsLandingSlug`); `SETTINGS_SECTIONS` has only the Workspace group.
- `enable_manual_linking = false` in `supabase/config.toml`, so linking Google to a password account isn't possible yet.

**Proposed split (needs your OK):** the plan's one Account prompt becomes **e** (this, the page without delete) and **f** (delete account). The whole thing came to about 25 source files, and deleting an account needs its own migration: `workspaces.created_by` is `on delete restrict`, so today the database refuses to delete any account that ever created a workspace, even one deleted in U12d.

**Build:**
- **Migration `u12_account`** (one migration; `new-migration` skill): a public `avatars` bucket (PNG, JPEG, WebP, 1 MB), one object per user at `<user_id>/avatar.<ext>`, written and deleted only by that user (a path helper like `private.branding_workspace_id`). No table, so no `workspace_id` (the bucket is per person, like `profiles`). §5.3 tests in `tests/rls/account.test.ts`: the user writes and replaces their own avatar; another user, anon and a wrong path are refused; a user can't update another's `profiles` row or columns outside the grant.
- **Use cases** in `modules/identity/application/` (accounts belong to identity, not settings), exported from `server.ts`:
  - `update-profile.ts`: full name (same schema as onboarding, 1–80 after trim).
  - `avatar-upload.ts`: signed upload URL for the caller's own path; `set-avatar.ts` saves the public URL to `avatar_url` (or clears it and removes the file).
  - `change-email.ts`: `auth.updateUser({ email })` with the redirect to `/auth/confirm?next=/w/<handle>/settings/account`. Both addresses confirm (`double_confirm_changes`). Same email refused; an email already in use gets the neutral answer "Check both inboxes to confirm the change." (no enumeration, PG-01).
  - `change-password.ts`: with a password already set, asks the current one, checked by a password sign-in on a stateless publishable-key client under the existing `signin` rate limit; without one (Google or email-link only), sets it. Minimum 8 characters (as the sign-up form). Then signs out other sessions, as `updatePassword` does.
  - `sign-in-methods.ts`: reads the identities (`getUserIdentities`). `unlink-google.ts`: unlinks Google; always allowed, since an email-link sign-in always remains.
  - `sign-out-others.ts`: `signOut({ scope: "others" })`.
  - Each fires `settings_updated` with `section: "account"` and the field group (never a value).
- **Linking Google** runs in the browser (`linkIdentity({ provider: "google" })`, back through `/auth/callback` to the Account page with a notice). Google's email must match the account's (PG-01's rule); a mismatch shows "This Google account uses a different email." and is unlinked again.
- **Page `/settings/account`**, every staff role (Owner, Admin, Member). Sub: "Your name, photo and how you sign in. Only you see this." Cards in this order:
  - **Profile:** photo (upload with progress and failure, remove), Full name, Save. Note "Shown on your avatar to your team and clients."
  - **Email:** current email, "Change email" field and button; after submit, "We've sent a link to both addresses. The change happens when you open both."
  - **Password:** "Change password" (current and new) or "Set a password" (new only), as above.
  - **Sign-in methods:** Email (always on), Google (Linked / Link Google / Unlink).
  - **Devices:** "Sign out of other devices" with the line "You stay signed in here."
  - `actions.ts` following rule 12, one action per card.
- **Navigation:** `SETTINGS_SECTIONS` gains an "Account" group with one section, `account`, first in the nav, for all staff roles; `settingsLandingSlug` sends Members there (they no longer get the 404 on `/settings`). Owner and Admin keep Workspace as their landing. The account menu's "Settings" link stays as it is. `group` widens to `"Account" | "Workspace"`.
- **Config:** `enable_manual_linking = true` in `supabase/config.toml`, and the same switch on DEV in the dashboard (Authentication › Sign In / Providers → "Allow manual linking"). You flip the DEV switch; staging and production get it at the beta gate.

**Rules to enforce:** ST-01 (only your own account, from any workspace you're staff in), PG-01's linking rule (one email, one account; Google linked only with the same verified email), no account enumeration.

**Hard constraints:**
- Rule 2: user-scoped clients only. No secret key in this prompt (U12f names the trusted flow for deleting a user).
- Rules 5, 6 (new migration only), 7, 8, 11 (no new dependency), 12.
- No `supabase db push` while another PR with a migration is open. None is open now.
- UI: `DESIGN.md` tokens only, sentence case, `lucide-react` at 1.8.

**Assumptions** (followed unless you say otherwise):
- **No phone, city, bio, links, job title, language, notifications or two-step sign-in**, though the prototype shows them: the plan lists only name and avatar. Job title is per workspace (U11) and stays in Team.
- **Clients' account page** comes with the portal (U14); this page is staff only.
- **Email change on DEV:** without custom SMTP, Supabase's default sender reaches only the project team's addresses (2 an hour). The end-to-end test confirms the change through `generateLink` (`email_change_current` and `email_change_new`), like sign-up does.
- **"Devices"** offers only "Sign out of other devices", not a list of sessions: Supabase has no API to list them.
- **Avatars are public URLs** (unguessable only by user ID), as logos are. Fine for a profile photo.

**Not in this prompt:**
- U12f: delete account (blocked while you own a workspace with other members; deletes a workspace you own alone through `delete_workspace`; `created_by` to `on delete set null`; the trusted flow that deletes the auth user).
- U14: the client's own account page. Avatars shown in tasks and chat arrive with those units.

**Acceptance (this prompt):**
- A Member opens `/settings` and lands on Account; they see no workspace section (U12-AC-03 still holds).
- Name and photo save and show in the account menu after a reload.
- A changed email takes effect only after both links are opened; the old email then no longer signs in.
- Changing the password needs the current one; a wrong one is refused with "That's not your current password."; afterwards another signed-in browser is signed out.
- "Sign out of other devices" signs out a second browser context and keeps this one.

**Tests to write and run:**
- **Unit:** profile, email and password schemas; section list (Member sees Account only; Owner sees both groups); `settingsLandingSlug` for Members.
- **Component:** the password card shows "Set a password" without the current field when no password exists; the avatar upload shows progress and its failure.
- **Database:** `tests/rls/account.test.ts` as above.
- **Integration:** `modules/identity/application/account.int.test.ts`: update profile, avatar URL, wrong current password, unlink Google refused when not linked.
- **End-to-end** (`tests/e2e/settings/account.spec.ts`): Member landing; name and photo save and reload; email change through both generated links; password change signs out a second context; sign out other devices; axe; 360 px. Google linking isn't run end to end (no Google test account); covered by the component test of the button and the callback's notice.

**Size:** about 18 source files (migration, 7 use cases, schemas, page, actions, 5 card components, sections, `server.ts`), config, plus 4 new test files and 2 changed.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/settings tests/e2e/team tests/e2e/shell
plus a runtime check of `/settings/account` with `pnpm dev` as Owner and as Member.

**Report back:** files changed · migrations added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

---

**Approved 2026-12-27 (founder, "go, split it and build U12e"):** Account splits into U12e (this) and U12f (delete account).

**As built (2026-12-27):**
- **As drafted:** migration `u12_account` (applied to DEV; no other PR open) with the `avatars` bucket and its policies; `/settings/account` with Profile, Email, Password, Sign-in methods and Devices; account use cases in `modules/identity`; Account first in the section nav for every staff role; Members land on it from `/settings`; `enable_manual_linking = true` in `supabase/config.toml`.
- **`profiles.avatar_url` renamed `avatar_path`.** It holds the bucket path, checked to be in the person's own folder (`profiles_avatar_path_own`), and the app builds the public URL. Nothing had ever written the column, so no data changed.
- **No "Set a password" mode.** Auth stores a random password hash for accounts made with an email link (and by the admin API), so the database can't tell who has a real one. The Password card always asks for the current password and offers **"Email me a link to set one"**, which sends the existing reset link (`sendPasswordLink`, same send limit as other auth email). `my_sign_in_methods` was dropped before the migration reached `main` (removed from DEV by hand to match), and the Sign-in methods card shows Password without an on or off state.
- **Current password checked twice.** `verify_my_password` (database, 10 tries per 15 minutes per person) gives a field error and a limit on any project; the change also sends `current_password` to Auth, because DEV has Auth's "require current password" setting on (found by the integration test).
- **Email change, first link:** `/auth/confirm` now tells the two halves apart. The first link has no session, so it shows "Link accepted. Open the link we sent to your other address too."; the second shows "Email updated".
- **Google link return:** `/auth/callback?link=google&next=…` returns to the Account page with a notice (linked, different email, or failed) and isn't counted as a sign-in. A Google account whose email isn't the account's is unlinked at once (PG-01 §3).
- **Photo in the account menu:** the menu's header shows the avatar (photo or initials) next to the name. The sidebar's Settings item stays Owner and Admin; Members reach Settings from the account menu.
- **Moved for sharing:** `SectionCard` and `applyServerErrors` to `components/flowdesk/`, the signed-URL upload to `lib/signed-upload.ts` (logo and photo share it).
- **Tests:** the end-to-end email test can't finish a double-confirmed change on DEV. Without SMTP the emails don't go, and each admin `generateLink` resets the other half's confirmation (checked against DEV). It checks the pending change, the same-email refusal and the first link's notice. The full change (both links, then signing in with the new address) waits for custom SMTP at the beta gate. Refreshes in the integration test wait out Auth's per-IP refresh limit (429), like sign-ins.
- **For the founder:** turn on Authentication › Sign In / Providers › "Allow manual linking" on DEV for Link Google to work there.
