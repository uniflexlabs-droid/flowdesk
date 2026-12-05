# U08a: Sign-in and password reset

**Goal:** bring `/auth/login`, `/auth/forgot-password` and `/auth/update-password` into line with PG-02 §3 and §8: one sign-in page for everyone with three methods and no role toggle, PG-02's error copy, rate limits on sign-in and reset requests, and `signed_in` sent for every method. This is the first of two prompts. U08b does landing (`resolveLanding`), deep links, sign-out and the "not part of any workspace" page.

**Read first:** mvp-plan unit U08, §2.10 (rate limits, analytics), §5.5. PG-02 §3, §7, §8, §9, §10, §13 (sign-in row). `app/auth/actions.ts`, `app/auth/_components/{login-form,role-switch,google-button,forgot-password-form,email-code-request}.tsx`, `app/auth/{login,error,update-password}/page.tsx`, `app/auth/{callback,confirm}/route.ts`, `lib/auth/{errors,rate-limits,account-created}.ts`, `lib/analytics.ts`, `tests/e2e/helpers/auth-admin.ts`, `tests/e2e/auth/sign-up.spec.ts`. DESIGN.md (auth screens).

**Starting point:** the login page has a Workspace/Client switch (`RoleSwitch`) that changes copy and button order. Wrong credentials say "That email and password don't match. Try again or reset your password." Password sign-in and the reset request have no app rate limit (sign-up, sign-in link, code and resend do, from U07a). A cancelled Google sign-in from the login page goes to `/auth/error?reason=oauth`. An expired reset link sends people to `/auth/error?reason=expired`, whose button goes to the login page. No `signed_in` event is sent. Sessions follow Supabase's defaults (refresh tokens don't expire).

**Build:**
- **Login page** (`login-form.tsx`): drop `RoleSwitch` and the client variant; delete `role-switch.tsx` (the segmented control stays in `components/ui/` and the gallery). One layout: email, password with "Forgot password?", **Sign in**, divider, Continue with Google (when enabled), Email me a sign-in link. Description "Sign in to your workspace or client portal". Footer "New to FlowDesk? Create a workspace" (name from `APP_NAME`), keeping `next`. No "Keep me signed in", no demo note.
- **Copy** (`lib/auth/errors.ts`, PG-02 §8):
  - wrong email or password: "Email or password is incorrect." (same for unknown emails, SG-02);
  - too many sign-in attempts (our limit or Supabase's 429 on sign-in): "Too many attempts. Try again in a few minutes, or use an email sign-in link.";
  - unconfirmed email keeps "Confirm your email first." with the Resend button.
- **Rate limits** (`lib/auth/rate-limits.ts`): a new `signin` kind, 10 per email and 30 per IP per 15 min, checked in `signInWithPassword` before Supabase is called. The limiter counts every attempt, not only failures (it has no "peek"; counting only failures would need a migration). `requestPasswordReset` uses the existing `send` kind. A hit on reset shows the existing "We've sent a few emails already" copy, which says nothing about the account.
- **Google failure from login**: `/auth/callback` and `GoogleButton` send a failure from the login page to `/auth/login?error=oauth` (keeping `next`), which shows "Google sign-in didn't complete." as an error banner. `/auth/error?reason=oauth` stays for old links.
- **Expired links** (PG-02 §8): `/auth/confirm` passes the link type, so an expired **recovery** link shows "This link has expired." with **Send a new reset link** (to `/auth/forgot-password`); an expired sign-in link keeps **Request a new link** (to `/auth/login`).
- **`signed_in` analytics** (`lib/auth/signed-in.ts`, method `password` | `link` | `google`, user ID only, server-side): from `signInWithPassword`, `verifyEmailCode`, `/auth/confirm` (`email`, `magiclink`) and `/auth/callback`. A sign-in that creates the account sends `account_created` instead, not both. Recovery and sign-up confirmation are not sign-ins for this event.
- **Session length** (SI-AS-02, see deviations): `supabase/config.toml` gets `[auth.sessions] inactivity_timeout = "720h"`.

**Rules to enforce:** SG-02. PG-02 §8 rows: wrong credentials, too many attempts, expired link, unconfirmed email, Google failure. PG-02 §9 (rate limits on sign-in and reset per IP and per email; IDs only in analytics).

**Hard constraints:** CLAUDE.md rules 2 (user-scoped client for auth; the secret key only in `lib/rate-limit.ts` and the e2e setup), 7, 8, 11 (no new dependency), 12 (actions Zod-parse and return a `Result`). DESIGN.md, existing auth components only. No migration.

**Deviations to approve:**
1. **30-day inactivity on hosted Supabase.** Session inactivity timeouts are a paid-plan setting on hosted projects. The value goes into `config.toml` now (the record of intent); setting it on staging and production moves to the beta gate (mvp-plan §6.3), with DEV left on the default. Until then sessions last until sign-out.
2. **The sign-in limit counts all attempts,** not only failed ones (see Build). Ten sign-ins in 15 minutes from one email is far past normal use.

**Not in this prompt (U08b):** `resolveLanding` in `post-auth.ts` and `set_last_workspace`; role-based landing (SI-AC-02); deep links surviving sign-in and the `no-access` notice (SI-AC-04, U08-AC-01); sign-out changes; "You're not part of any workspace" (SI-BR-11); removed member gets the 404 (SI-AC-10). `update-password` still ends on `/dashboard` until U08b. Q-05 (portal subdomain sessions) is decided with U08b–U09. Turning Turnstile on for sign-in and reset (beta gate).

**Acceptance:** SI-AC-01 (Google part manual: provider off). SG-02.

**Tests to write and run:**
- Unit `lib/auth/errors.test.ts`: new copy; a 429 on sign-in maps to the sign-in limit message.
- Unit `lib/auth/rate-limits.test.ts`: the `signin` limits.
- Unit `lib/auth/signed-in.test.ts`: method and IDs only; nothing sent when the sign-in created the account.
- Integration `lib/auth/rate-limits.int.test.ts` (DEV): the eleventh sign-in attempt for one email in the window is refused.
- End-to-end `tests/e2e/auth/sign-in.spec.ts`:
  - no role toggle, no "Keep me signed in"; three methods present (SI-AC-01);
  - password sign-in for an owner → signed in, lands on `/dashboard`;
  - wrong password and an unknown email show the same message (SG-02);
  - sign-in link from `generateLink` (`magiclink`) → signed in;
  - forgot password → check message → recovery link from `generateLink` → new password → signed in; the old password no longer works;
  - expired or reused recovery link → "This link has expired." with the reset button;
  - eleven failed attempts → the too-many-attempts message;
  - `/auth/login?error=oauth` shows the Google message;
  - axe on login, forgot password, update password; 360 px.
- Manual: Google sign-in (provider off on DEV).

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/auth

**Report back:** files changed · migrations added (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-05):**
- New: `lib/auth/signed-in.ts` (+ test), `tests/e2e/auth/sign-in.spec.ts`. Changed: `app/auth/{actions.ts,login/page.tsx,error/page.tsx,callback/route.ts,confirm/route.ts}`, `app/auth/_components/{login-form,google-button}.tsx`, `lib/auth/{errors,rate-limits}.ts` and their tests, `lib/auth/rate-limits.int.test.ts`, `tests/e2e/helpers/auth-admin.ts`, `supabase/config.toml`, mvp-plan §6.3. Deleted `app/auth/_components/role-switch.tsx`. No migration.
- Changes from the draft:
  - **One function for the sign-in events.** `trackSignIn` sends `account_created` for the sign-in that confirmed a new account, else `signed_in`. It replaces `trackAccountCreated` in `verifyEmailCode`, `/auth/confirm` (`email`, `magiclink`) and `/auth/callback`; sign-up confirmation (`type=signup`) still sends only `account_created`.
  - **The limit test fills the counter.** Eleven real attempts set off Supabase's own per-IP sign-in limit (every request reaches Supabase from the app server's IP), which then answered parallel tests with 429. The end-to-end test fills the app's counter for one email through `rate_limit_hit` (`fillSignInLimit`) and makes one attempt; the integration test checks that the eleventh hit is refused.
  - A Supabase 429 on password sign-in shows the same "Too many attempts … use an email sign-in link" message as the app's limit.
  - An expired reset link goes to `/auth/error?reason=expired-reset`. `/auth/error?reason=oauth` stays for old links.
- Follow-ups:
  - **Supabase limits by the app server's IP.** Auth calls from server actions reach Supabase from the server (Vercel in production), so Supabase's per-IP sign-in and sign-up limits count every user together. Check before the beta gate whether Supabase can take the client IP from the server, or raise the hosted limits. The app's own limits use the client IP.
  - Sessions: the 30-day inactivity timeout is set on hosted projects at the beta gate (mvp-plan §6.3).
- Results: typecheck and lint clean. `pnpm test` (42 files, 507), `pnpm test:int` (6 files, 24), `pnpm db:test` (12 files, 245, DEV) and `pnpm test:e2e` (54: the whole suite, desktop and 360 px, including `pnpm build`) passed. Not run: Google sign-in (manual; provider off on DEV).
