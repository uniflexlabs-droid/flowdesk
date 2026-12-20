# U11c — Invite page: accept, wrong account, and sign-in with the invited email locked

**Goal:** a person who opens a member invite link joins the workspace with the invite's access, whether they're signed in, have an account, or are new, and never through workspace setup. Third of three prompts: U11a built the use cases and U11b the Team page that sends invites.

**Read first:** mvp-plan unit U11 (with the U11a and U11b *As built* notes), §2.4, §2.6. PG-02 §3, §4, §5.3, §5.4, §8, §9, §10, §11, §13 (new screens). `DESIGN.md` (auth card, buttons, notices) and the prototype's sign-in CSS only. `docs/specs/U11a-team-invites-data.md` (error codes, `peek_invitation`, `accept_invitation`). `docs/specs/U08a-sign-in.md` and `docs/specs/U08b-landing-sign-out.md` (`next`, `resolvePostAuthPath`, notices). The Next 16 docs on Proxy and server actions (`node_modules/next/dist/docs/`).

**Starting point:**
- `modules/identity/server.ts` already exports `previewInvite` (rate-limited per IP: `invite_peek`, 30 in 15 min) and `acceptInvite` (tracks `invite_accepted`, returns the role's landing path).
- `previewInvite` returns `pending` (kind, role, full email, workspace name and handle, inviter name, sent and expiry dates), `accepted`, or `unusable`. Unknown, cancelled and expired all look the same.
- `accept_invitation` locks the invite and checks that the signed-in email is the invited one and is confirmed. A repeat by the same person returns their membership.
- `resolveLanding` already treats a path outside `/w/` as open to any signed-in person, so `next=/invite/<token>` survives sign-up and skips `/onboarding`.
- `maskEmail` is in `domain/invitations.ts`.
- Users can update their own `profiles.full_name` (column grant plus own-row policy).
- `lib/middleware.ts` sends a signed-out visitor to `/auth/login` for every path outside `/auth`, so `/invite` isn't reachable signed out yet.

**Build:**
- **Proxy:** add `/invite/` to the public paths in `lib/middleware.ts`. The page checks the session itself.
- **Screen rules** `modules/identity/domain/invite-screen.ts`: a pure `inviteScreen(preview, session)` that picks one of the screens below. `session` is null or `{ email, emailConfirmed, isMemberOfWorkspace }`. Exported from `index.ts`.
- **Route `app/invite/[token]/page.tsx`**: the auth layout's card, with data behind `<Suspense>`. It reads the token, calls `previewInvite` and reads the session with `getClaims()`. Screens (PG-02 §5.3, §13):
  - **Unusable:** "This invite has expired or was cancelled." and "Ask the person who invited you to send a new one." It never says which of the three it was (PG-02 §8). The workspace name isn't known here, so the copy can't name it (see deviations).
  - **Already accepted** (SI-BR-05): signed in, go to `resolvePostAuthPath`; signed out, go to `/auth/login`.
  - **Already a member** of that workspace: go to their landing page for that workspace.
  - **Signed in as the invited email:** the Accept screen (below).
  - **Signed in as another email:** "This invite is for a••••@x.com." (`maskEmail`), with a **Sign out and continue** button. It signs out and opens sign-in with `next=/invite/<token>`. When the person just came back from Google (`via=google` on the invite URL, see Google below), the copy is "This Google account uses a different email. Use the invited email instead."
  - **Signed out:** the workspace name, who invited them, the access, and the invited email shown locked. Three ways in:
    - **Email me a sign-in link** (the default). It makes the account if there's none.
    - **Continue with Google.**
    - **Sign in with a password** and **Create a password instead**, linking to `/auth/login` and `/auth/sign-up` with `next=/invite/<token>`.
  - **Accept screen:**
    - The workspace's initials mark (no logo until U14), the workspace name, "<Inviter> invited you to join as Member" (or Admin), and one button: **Join <workspace>**. A client invite says **Open my project** (client invites are sent from U14).
    - If the profile has no name yet, a **Your name** field (2–80 characters) sits above the button. It's empty, and required.
  - Page title "Join <workspace>", or "Invite" on the unusable screen. The page carries `noindex`.
- **Server actions** `app/invite/[token]/actions.ts`:
  - `acceptInviteAction({ token, fullName? })` follows rule 12. It Zod-parses the input, requires a session (there's no workspace to resolve before joining; the database decides), calls `acceptInvite`, and redirects to the returned path.
    - `FORBIDDEN` → the wrong-account copy.
    - `LIMIT_REACHED` → the no-seat message.
    - Unusable → the unusable screen.
    - `INTERNAL` → "We couldn't join you to <workspace>. Nothing was saved. Try again." A retry is safe (SI-AC-08).
  - `signOutToInviteAction({ token })` signs out and redirects to `/auth/login?next=/invite/<token>`.
- **`acceptInvite` takes an optional `fullName`.** When it's given and the profile has no name, the use case saves it with the user-scoped client before accepting. That keeps one use case per action. The browser never sends a role or a workspace (SI-BR-07, SI-AC-11).
- **Invited email locked on sign-in and sign-up:**
  - When `next` is `/invite/<token>`, the login and sign-up pages call `previewInvite` on the server. For a pending invite they pass the invited email to the form as `lockedEmail`.
  - The field shows it read-only, with "This invite is for this email." below it. `EmailCodeRequest` uses the same email.
  - The locked email comes from the database, never from a query parameter. The database still decides at accept (SI-BR-01). If the preview isn't pending, the forms stay as they are.
  - Sign-up keeps Turnstile and the confirmation email. The confirm link carries `next`, so the new account lands on the invite page, not `/onboarding` (SI-AC-09's member half).
- **Google:** with an invite `next`, `GoogleButton` sends `next=/invite/<token>?via=google`. Google can't be told which email to use, so a different Google account makes or signs into that account. It then lands on the wrong-account screen with the Google copy and can sign out and continue.
- **Analytics:** none new. `invite_accepted` is tracked in `acceptInvite`.

**Rules to enforce:** SI-BR-01, SI-BR-02, SI-BR-05, SI-BR-06, SI-BR-07, TM-03 (at accept). PG-02 §8 (one message for unknown, cancelled and expired). PG-02 §9 (masked email on the wrong-account screen, rate limit on lookups).

**Hard constraints:**
- Rule 2: user-scoped client only. The page and both actions run as the visitor; `peek_invitation` is granted to `anon`.
- Rule 4: who may accept, and with which role, is decided in `accept_invitation`. The page only picks a screen.
- Rule 5: routes import `modules/identity/server` and `index` only.
- Rule 12: both actions follow the five steps.
- Rules 7, 8, 11: no new dependency, no migration.
- Open-redirect guard: every `next` still goes through `safeNext`.
- UI: `DESIGN.md` tokens and variants only. No `dark:`, hex, pixel radii or emoji. Lucide icons at `strokeWidth={1.8}`. Sentence case.

**Deviations from the plan:**
- **No "account exists?" branch.** PG-02 §5.3 sends a signed-out visitor to sign-in or sign-up depending on whether an account exists. Telling them apart would reveal which emails have accounts (PG-02 §8 says the same about sign-in errors). So one screen offers the email link, which works either way, plus password sign-in, create a password, and Google. Both PG-02 paths are still reachable.
- **The unusable copy doesn't name the workspace.** PG-02 §5.3 says "Ask <workspace> to send a new one", but an unknown token has no workspace, and naming it for a cancelled or expired one would tell those apart. The copy is "Ask the person who invited you to send a new one."
- **No workspace logo** on the Accept screen until logos arrive (U12 settings, U14 portal branding). It uses the initials mark the switcher already uses.
- **The new invitee's name starts empty.** The name the inviter typed (`invitations.name`) isn't returned by `peek_invitation`, and returning it would need a migration. The invitee types their own name once. See the question below.

**Not in this prompt:** sending client portal invites, and the portal landing for them (U14; this page already handles `kind: "client"`). Settings › Account and "Sign out of all devices" (U12). Seat purchase (U46). Turnstile keys and custom SMTP on hosted projects (beta gate).

**Acceptance (this prompt):**
- SI-AC-06: wrong account refused, on screen and by direct action call.
- SI-AC-07: expired refused; after a resend the new link works and the old one doesn't.
- SI-AC-08: double click and retry make one membership.
- SI-AC-11: a role sent in the request is ignored.
- SI-AC-09, member half: a new invitee never sees `/onboarding`.
- U11-AC-02 at accept: with no seat free, accepting shows the no-seat message.
- PG-02 §12's end-to-end "member invite → accept with a new account → lands on My work" (Dashboard until U18).

**Tests to write and run:**
- **Unit:** `invite-screen.test.ts`, one case per screen, including the accepted invite signed in and signed out, an unconfirmed email, a case-insensitive email match, and the `via=google` copy. `lib/middleware` keeps `/invite/` public. The new `fullName` rule in `schemas.test.ts`.
- **Component:**
  - The Accept card: the name field only when the profile has none, and each error code's copy.
  - The wrong-account card: the masked email.
  - The login and sign-up forms with `lockedEmail`: read-only, and the value posted is the locked one.
- **Integration** (`team.int.test.ts`): `acceptInvite` with `fullName` saves the name once and doesn't overwrite an existing one; accepting twice returns the same path.
- **End-to-end** (`tests/e2e/team/invite.spec.ts`). Links are built from the token the fixture or the outbox gives, not `NEXT_PUBLIC_SITE_URL` (U11b follow-up).
  - A new account through the email link: Owner invites, the visitor opens the link signed out, requests the link, confirms through `generateLink`, enters a name, joins, and lands on Dashboard as a Member. They never see `/onboarding`.
  - An existing account signs in with a password from the invite page, with the email locked, and joins.
  - The wrong account sees the masked email, signs out and continues, and the email is locked on sign-in.
  - An expired invite (fixture moves `expires_at`), a cancelled one, and a made-up token all show the same screen.
  - Resend: the old link shows the unusable screen and the new link works.
  - A double click on Join makes one membership.
  - An accepted link opened again goes to the landing page.
  - No seat free at accept shows the no-seat message.
  - axe on the signed-out, Accept, wrong-account and unusable screens.
  - The spec resets the `invite_peek` rate limit for its IP between tests, so 30 lookups don't trip it.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/team tests/e2e/auth
plus a runtime check of `/invite/<token>` with `pnpm dev`: signed out, signed in as the invitee, and as someone else.

**Question before go:** the new invitee types their name with an empty field (no migration), or a small migration makes `peek_invitation` also return the name the inviter typed, so the field comes prefilled? Recommendation: empty field, no migration. It keeps U11c to screens only, and the invitee knows their own name best.

**Report back:** files changed · migrations added (none expected) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-20):**
- **Branch:** `u11c-invite-page`, built on `u11b-team-screens` while PR #24 was open, then rebased onto `main` after #24 merged.
- **Founder's answer at "go":** the name field starts empty. No migration.
- **Screens and actions:** built as drafted.
  - The page calls a new use case, `loadInvitePage` (`modules/identity/application/load-invite-page.ts`). It runs `previewInvite`, reads the session and the membership, and picks the screen with `inviteScreen`. The page stays a thin route.
  - The Accept form, the signed-out ways in and "Sign out and continue" live in `app/invite/[token]/_components/`. They reuse the auth components, which modules can't import.
  - `WorkspaceMark` moved out of the account menu into `modules/identity/components/workspace-mark.tsx` for the Accept screen.
- **Small differences from the draft:**
  - The session check has no `emailConfirmed`. A Supabase session only exists after confirmation, and `accept_invitation` still checks it.
  - The name rule is `setupFullName` (1–80 characters, the same as onboarding), not 2–80.
  - The page title is "Invite" on every screen. Naming the workspace would need a second invite lookup in `generateMetadata`.
  - Proxy's `/invite/` exception is tested end to end (a signed-out visit), not by a unit test; `lib/middleware.ts` has no unit tests.
  - Each e2e test already sends a random `x-forwarded-for`, so the `invite_peek` limit never trips and no reset was needed.
- **Helpers:** `requestIp()` in `lib/auth/rate-limits.ts`. `invitedSignIn(next)` in `app/auth/_components/invited-email.ts` (server-only) gives the login and sign-up pages the locked email and Google's `?via=google` return path. `signInThroughUi` skips a locked email field.
- **Tests:**
  - New: unit `invite-screen.test.ts` (10 tests) and the `acceptInviteSchema` case. Component `app/invite/[token]/_components/invite.test.tsx` (11 tests, which also cover the locked login and sign-up forms). Integration: 2 tests in `team.int.test.ts`. End-to-end `tests/e2e/team/invite.spec.ts` (5 tests per size).
  - Results: typecheck and lint passed. `pnpm test`: 672 of 672. `pnpm test:int`: 54 of 54. `pnpm db:test`: 378 of 378.
  - `pnpm test:e2e`, one size at a time with 4 workers: phone 55 of 55. Desktop 54 of 55: one plan-spec sign-in hit Supabase's per-IP limit (Q-07) and passed on a re-run of that spec (3 of 3).
  - An earlier run of both sizes with 2 workers hit the same limit in 3 tests. The new spec's sign-ins now go through the retrying helper.
- **Not run:** a separate `pnpm dev` runtime check (the e2e suite drove every screen on a production build at both sizes), Google sign-in (manual), and the page's own email send (no SMTP on DEV; e2e uses `generateLink`).
