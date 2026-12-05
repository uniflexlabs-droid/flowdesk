# U06b: Guards and landing rules

**Goal:** the server-side guards every studio and portal page and action will call (`requireUser`, `requireMember`, `requireClient`, with the handle-history redirect), and the PG-02 §4 landing rules as one pure function, `resolveLanding`, with unit tests. Second of two prompts; U06a built the data.

**Read first:** mvp-plan unit U06, §2.3 (`modules/` layout), §2.6, §2.9 (Result, errors). PG-02 §4, SI-BR-10, SI-BR-11, SI-AC-02, SI-AC-09, SI-AC-10. `lib/auth/{post-auth,redirect,notices}.ts`, `lib/server.ts`, `lib/result.ts`, `lib/errors.ts`, migration `20261203164300_u06_identity_data.sql` (helpers, `workspace_handle_history`, `profiles.last_workspace_id`). Next 16 docs in `node_modules/next/dist/docs/` for `redirect`, `notFound` and `forbidden`/`unauthorized`.

**Starting point:** `lib/auth/post-auth.ts` sends a user with any membership to `next` or `/dashboard`, otherwise creates the workspace from sign-up metadata or sends them to `/onboarding`. There are no guards, no `modules/` folder, and no `/w/[handle]` routes (those come in U09).

**Build:**
- **`modules/identity/`**: the first module. `index.ts` (the only import path), `domain/landing.ts`, `domain/landing.test.ts`.
- **`resolveLanding(input): { path: string; notice?: "no-access" }`**, pure, no I/O. Input: the invite token (if any), the `next` value (if any), the user's memberships (`workspaceId`, `handle`, `role`), `lastWorkspaceId`. It follows PG-02 §4 in order:
  1. Invite token → `/invite/<token>`.
  2. `next` passes `safeNext` and the user can open it → `next`. Paths under `/w/<handle>/` need a membership in that handle: `/w/<handle>/portal…` needs the client role, any other `/w/<handle>/…` needs a staff role. Other paths (e.g. `/onboarding`) pass.
  3. `next` given but not allowed → rule 4's destination with `notice: "no-access"` ("You don't have access to that page").
  4. Memberships → last-used workspace if still a member, else the owned one, else the first by join order. Role page: Owner, Admin, Member → `/w/<handle>/dashboard` (Member moves to My work in U18), Client → `/w/<handle>/portal`.
  5. No memberships → `/onboarding`.
- **`lib/auth/guards.ts`** (`server-only`), using the user-scoped client only:
  - `requireUser()`: `getClaims()`; no user → redirect to `/auth/login?next=<current path>` when the caller passes a path, else `/auth/login`. Returns `{ userId, email }`.
  - `requireMember(handle, { roles? })`: resolves the workspace by handle and the caller's membership row (RLS decides what is visible). Not a member, a client, or role not in `roles` → `notFound()` (SI-AC-10: no hint that the workspace exists). Returns `{ user, workspace, membership }`.
  - `requireClient(handle)`: the same, for the client role, also returning `clientId`.
  - **Handle-history redirect:** a handle that isn't current but is in `workspace_handle_history` of a workspace the caller belongs to redirects to the new handle's landing page for their role. A non-member sees only `notFound()` (the history table is members-only).
  - Lookup logic lives in a plain function taking a Supabase client (`loadMembership(supabase, handle)`) so it can be tested against DEV. The exported guards only add `createClient`, `redirect` and `notFound`.
- **`notice: "no-access"`** added to `lib/auth/notices.ts`.

**Rules to enforce:** PG-02 §4 rows 1–5 and role table, SI-BR-10 (membership read on every call, never cached in the session or across requests), SI-BR-11 (no memberships → `/onboarding`; the "not part of any workspace" page is U08b). mvp-plan §2.6.

**Hard constraints:** CLAUDE.md rules 2 (user-scoped client only; no `lib/admin.ts`), 4 (landing rules in `domain/` once), 5 (other code imports `@/modules/identity` only), 7, 8. No new dependency. No migration.

**Deviation to approve:** the plan says U06 replaces the landing logic in `lib/auth/post-auth.ts`. `resolveLanding` returns `/w/<handle>/…` paths, and those routes don't exist until U09, so wiring it in now would break sign-in. **`post-auth.ts` stays as it is**; U08b (landing, deep links) switches it to `resolveLanding` and `set_last_workspace` once U09's routes exist. The plan's U06 and U08 notes are updated to say so.

**Not in this prompt:** wiring `resolveLanding` into `post-auth.ts`, the auth routes or `proxy.ts` (U08b). `/w/[handle]` layouts and pages, the switcher (U09). `/invite/[token]` (U11, U14). The "not part of any workspace" page (U08b). Calling `set_last_workspace` (U09). Keeping the rest of a deep link when redirecting from an old handle (U12, which builds handle rename). Plan and seat checks (U10).

**Acceptance:** U06-AC-03. SI-AC-02 and SI-AC-09 at the rule level (end-to-end in U08 and U14). SI-AC-10 at the guard level.

**Tests to write and run:**
- Unit `modules/identity/domain/landing.test.ts`: every PG-02 §4 row; last workspace preferred, dropped when no longer a member, then owned, then first; each role's page; client deep link into studio refused and staff deep link into portal refused, both with the notice; `next` failing `safeNext` (`https://example.com`, `//evil`) ignored without a notice; invite beats `next`.
- Integration `lib/auth/guards.int.test.ts` (against DEV, fixtures from `tests/fixtures/factories.ts`): `loadMembership` returns the workspace and role for an Owner, Member and Client; nothing for an outsider and for a removed member on the next call (SI-AC-10); an old handle resolves to the new one for a member and to nothing for an outsider.
- `redirect`/`notFound` wrappers are thin and are exercised end-to-end from U09.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens; `pnpm test:e2e` not needed)

**Report back:** files changed · migrations added (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-05):**
- `modules/identity/{index.ts,domain/landing.ts,domain/landing.test.ts}`, `lib/auth/guards.ts`, `lib/auth/guards.int.test.ts`. No migration.
- Changes from the draft, all forced by the §2.4 lint rules or the existing code:
  - `resolveLanding` takes `next` already passed through `safeNext`, since `domain/` may not import `lib/auth`. Refused `next` values are the caller's to drop (covered by `lib/auth/redirect.test.ts`).
  - An old handle redirects to `/w/<new-handle>`, not the role page: `lib/` may not import `modules/`. U09's `app/w/[handle]/page.tsx` sends each role on (noted in the plan's U09).
  - `loadMembership(supabase, userId, handle)` takes the user ID too.
  - The `no-access` notice is not added to `lib/auth/notices.ts`: that file holds success toasts only. U08b shows it (noted in the plan's U08).
- An anonymous client gets a permission error (42501) from `workspaces`, not empty rows. The guards call `requireUser` first, so it never reaches the lookup; the case is not in the integration test.
- Results: typecheck, lint, `pnpm test` (35 files, 459), `pnpm test:int` (3 files, 14), `pnpm db:test` (12 files, 243) passed. `pnpm test:e2e` not run (no screens).
