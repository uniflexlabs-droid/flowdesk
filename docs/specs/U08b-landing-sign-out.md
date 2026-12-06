# U08b: Landing, deep links, sign-out and no-workspace page

**Goal:** after any sign-in, people land where PG-02 §4 says. That is their last-used workspace, else the one they own, else their first membership, each on the page for their role. A deep link brings them back to that page if they have access. If they don't, they get their usual page and "You don't have access to that page". Someone removed from every workspace sees "You're not part of any workspace". Access is checked on every request, so a removed member gets a 404 on their next request. This is the second of two prompts; U08a did sign-in and reset.

**Read first:** mvp-plan unit U08 (and U09 scope, for the placeholder boundary), §2.6. PG-02 §4, §6, §7, §8 (deleted workspace row), §11 (SI-AC-02–04, SI-AC-10). `modules/identity/{index,server}.ts`, `modules/identity/domain/landing.ts` (+ test), `lib/auth/{post-auth,redirect,notices,guards}.ts`, `lib/middleware.ts`, `app/auth/actions.ts`, `app/auth/{callback,confirm}/route.ts`, `app/auth/sign-up/page.tsx`, `app/auth/_components/auth-notice.tsx`, `app/onboarding/{page,actions}.ts(x)`, `app/(app)/dashboard/page.tsx`, migration `u06_identity_data` (`set_last_workspace`, `profiles.last_workspace_id`), `tests/e2e/helpers/auth-admin.ts`, `tests/fixtures/factories.ts` (`addMember` with `client`). DESIGN.md (auth screens, toasts).

**Starting point:** `resolveLanding` and `workspaceLandingPath` exist in `modules/identity` (U06b), and nothing calls them. `resolvePostAuthPath` sends anyone with a membership to their `next` or `/dashboard`, without checking access to `next`. The only signed-in page is the placeholder `app/(app)/dashboard/`, which shows the first membership. No `/w/[handle]/…` route exists, so the guards (`requireMember`, `requireClient`) have no callers. `set_last_workspace` exists in the database and is never called. Signed-in visitors to guest-only auth pages, `updatePassword`, the email-change confirmation and onboarding all go to `/dashboard`. Sign-out (`signOut`, local scope) exists on the placeholder.

**Build:**
- **Q-05 decision, ADR-0009** (`docs/decisions/ADR-0009-client-portal-hosting.md`):
  - The portal lives at `/w/<handle>/portal` on the app's domain, with its own layout (U14).
  - Sessions are host-only cookies. No shared cookie domain.
  - `client.<site>` is not built.
  - Full white-label custom domains (`portal.studio.com`) come later as a pricing feature, and the ADR records what they need: a sign-in per host, a Proxy lookup from host to handle, portal auth emails sent by us (`generateLink` + Resend), email links only (no Google) on custom domains, and one `portalUrl` helper from U14 onward.
  - It supersedes the 2026-11-30 "client portal on its own subdomain" line in STATE.
- **Landing rules** (`modules/identity/domain/landing.ts`): a new input `hadWorkspace` (true when the profile has a `last_workspace_id`). With no memberships, `hadWorkspace` leads to `NO_WORKSPACE_PATH` (`/no-workspace`), else `/onboarding` (SI-BR-11). Unit tests for both.
- **Use cases** (`modules/identity/application/`, exported from `server.ts`):
  - `loadLanding(supabase, userId)`: the caller's memberships (role, handle, joined date; workspaces not deleted) and `last_workspace_id`, as `LandingInput` minus `next`.
  - `setLastWorkspace(supabase, workspaceId)`: calls `set_last_workspace`; a failure is logged, never shown.
- **`lib/auth/post-auth.ts`:** `resolvePostAuthPath(supabase, next?, notice?)` loads the landing, passes `next` through `safeNext` (a refused `next` becomes "none", so U08-AC-01 lands without a notice), calls `resolveLanding`, and adds `?notice=no-access` or the caller's notice. `safeNext` gets an optional `null` fallback; its default stays as is for other callers.
- **Callers switch to the landing:**
  - `signInWithPassword`, `verifyEmailCode`, `/auth/callback`, `/auth/confirm` (sign-in, magic link and email change, keeping `email-changed`) and the signed-in redirect on `/auth/sign-up`;
  - `updatePassword` (with `password-updated`);
  - onboarding: the action uses `workspace-ready` on first create, and the page's "already a member" redirect.
- **`/dashboard`:** the placeholder moves out (see next item). `app/dashboard/page.tsx` becomes a redirect to the landing, carrying `?notice`. Proxy's guest-only redirect and old links keep working, and U09 keeps it as its "/dashboard redirects to the last workspace".
- **Guarded placeholders** (deviation 1):
  - `app/w/[handle]/(studio)/dashboard/page.tsx`: `requireMember`. The current placeholder card shows the workspace name, the signed-in email and **Sign out**.
  - `app/w/[handle]/portal/page.tsx`: `requireClient`. A plain card: studio name, "Signed in as …", **Sign out**.
  - Both call `setLastWorkspace` for that workspace, sit behind `<Suspense>` (params and session are per request), and mount `AuthNotice`.
  - `app/w/[handle]/page.tsx` redirects to `workspaceLandingPath` for the caller's role. The guards already send old handles there.
  - Unknown handles and workspaces the person isn't in get Next's default 404 until U09.
- **No-workspace page** (`app/no-workspace/page.tsx`, AuthShell):
  - "You're not part of any workspace", "You no longer have access to a workspace. Create your own, or ask the studio to invite you again.";
  - **Create a workspace** (to `/onboarding`) and **Sign out**;
  - a person who has memberships is redirected to their landing.
- **`no-access` notice** (`lib/auth/notices.ts`, `auth-notice.tsx`): notices get a tone. `no-access` is "You don't have access to that page" with the info tone (`toast.info`); the others stay success.
- **Sign-out:** keeps local scope and `/auth/login?notice=signed-out` (SI-BR-09). It's checked from both placeholders. "Sign out of all devices" is U12.

**Rules to enforce:** PG-02 §4 (rows 2–5, role table; row 1 invites is U11/U14), SG-01, SG-03 / SI-BR-10, SI-BR-11, PG-02 §8 "workspace deleted" (deleted workspaces are left out of the landing).

**Hard constraints:** CLAUDE.md rules 2 (user-scoped client only), 5 (other code imports `modules/identity` only through `index.ts` / `server.ts`), 7, 8, 11, 12. DESIGN.md: existing auth components and Card only, no new primitives. No migration.

**Deviations to approve:**
1. **Guarded placeholders pulled forward from U09 and U14** (founder, 2026-12-05): the studio dashboard placeholder moves to `/w/[handle]/(studio)/dashboard`, a portal placeholder is added at `/w/[handle]/portal`, `/w/[handle]` gets its redirect, and `/dashboard` becomes a redirect. Without them, SI-AC-02, SI-AC-04 and SI-AC-10 can't be tested. U09 replaces the studio page and adds the layout, 404 and switcher; U14 replaces the portal page.
2. **`set_last_workspace` is called from the two workspace pages,** not a layout (U09 moves it into the studio layout and the switcher).
3. **"Not part of any workspace" uses `profiles.last_workspace_id`** to tell a removed person from a new one. Someone removed before ever opening their workspace, or whose last workspace was deleted (the foreign key sets it to null), goes to `/onboarding` instead. Both pages offer the same next step.
4. **Q-05 is closed as above.** `client.<site>` is dropped in favour of path-based portals now and custom domains later. Custom domains have no feature key yet (pricing §7 "Later").

**Not in this prompt:** invite acceptance and landing row 1 (U11, U14). App shell, sidebar, switcher and `workspace_switched` (U09a). The designed 404 and error pages (U09a). My work for Members (U18). Portal layout, branding, `portalUrl` and the portal sign-in page (U14). Sign out of all devices (U12). Custom domains (later unit).

**Acceptance:** SI-AC-02 (Owner → dashboard; Member → dashboard until U18; Client → portal), SI-AC-03, SI-AC-04, SI-AC-10, SI-BR-11, U08-AC-01.

**Tests to write and run:**
- Unit `modules/identity/domain/landing.test.ts`: `hadWorkspace` → `/no-workspace`; no `hadWorkspace` → `/onboarding`.
- Unit `lib/auth/redirect.test.ts`: `null` fallback. `lib/auth/notices` test: the `no-access` tone.
- Integration `lib/auth/post-auth.int.test.ts` (DEV, rewritten):
  - Owner, Member and Client land on their pages;
  - last-used workspace wins;
  - `next` with access passes through; without access → usual page + `no-access`;
  - `https://example.com` → usual page, no notice;
  - removed person with `last_workspace_id` → `/no-workspace`;
  - deleted workspace is skipped.
- Integration `modules/identity/application/set-last-workspace.int.test.ts`: sets it for a member; a non-member's call changes nothing.
- End-to-end `tests/e2e/auth/landing.spec.ts`:
  - Owner signs in → `/w/<handle>/dashboard`;
  - Member → dashboard;
  - Client → `/w/<handle>/portal`;
  - signed out, open `/w/<handle>/dashboard` → sign in → back on that page (SI-AC-04);
  - `next=https://example.com` → normal landing (U08-AC-01);
  - `next` to another workspace → usual page with "You don't have access to that page";
  - a Member's membership is deleted while signed in → next request 404s (SI-AC-10), and the next sign-in → "You're not part of any workspace";
  - Client opening the studio dashboard → 404;
  - sign out from both placeholders → login with "Signed out";
  - axe on both placeholders and the no-workspace page; 360 px.
- Existing e2e (`sign-in`, `sign-up`, `onboarding`) updated from `/dashboard` to the workspace URL.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/auth

**Report back:** files changed · migrations added (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups (custom-domain feature key in pricing; STATE Q-05 closed).

**As built (2026-12-05):**
- New:
  - app: `app/w/[handle]/{page.tsx,(studio)/dashboard/page.tsx,portal/page.tsx,_components/placeholder-card.tsx}`, `app/dashboard/page.tsx` (redirect), `app/no-workspace/page.tsx`;
  - identity module: `modules/identity/application/{load-landing,set-last-workspace,post-auth-path}.ts` (+ int tests), `modules/identity/data/landing.ts`;
  - tests: `lib/auth/notices.test.ts`, `tests/e2e/auth/landing.spec.ts`, `tests/e2e/helpers/sign-in.ts`;
  - `docs/decisions/ADR-0009-client-portal-hosting.md`.
- Changed: `app/auth/{actions.ts,callback/route.ts,confirm/route.ts,sign-up/page.tsx,_components/auth-notice.tsx}`, `app/onboarding/{page.tsx,actions.ts}`, `lib/auth/{guards,notices,redirect}.ts`, `modules/identity/{index,server}.ts`, `modules/identity/domain/landing.ts` (+ test), e2e helpers and the sign-in, sign-up and onboarding specs.
- Deleted: `app/(app)/dashboard/page.tsx`, `lib/auth/post-auth.ts` (its int test moved to the module). No migration.
- Changes from the draft:
  - **The landing lives in `modules/identity`** (`resolvePostAuthPath` in `server.ts`), not `lib/auth/post-auth.ts`: lint forbids `lib/` importing `modules/`. If the memberships can't be read it returns `/dashboard`, which throws to the error page instead of looping.
  - **Notices go through the landing** (`{ notice }`), so `no-access` wins over `signed-in` and the others.
  - `requireAccess` is exported from `lib/auth/guards.ts` for the `/w/[handle]` redirect.
  - **UI sign-ins in e2e retry Supabase's 429** (`signInThroughUi`, exponential backoff, up to 5 tries). The landing spec has a 90 s timeout. The app's own limit test still clicks once.
- Follow-ups:
  - `db:test` and `test:e2e` run back to back from one machine can use up DEV's sign-in allowance (Q-07). Run them a few minutes apart, as CI's single job may also need.
  - A best-effort `set_last_workspace` can be refused (42501) when a membership is removed mid-render; it is logged only.
  - Custom-domain feature key (Q-08).
- Results:
  - Passed: typecheck and lint (clean), `pnpm test` (43 files, 514), `pnpm test:int` (7 files, 32), `pnpm db:test` (12 files, 245, DEV), `pnpm test:e2e` (70, whole suite, desktop and 360 px, including `pnpm build`), twice clean when run on its own.
  - Failed: one run straight after `db:test`, 6 of 70, all Supabase "Too many attempts".
  - Not run: Google sign-in (manual; provider off).
