# U07a: Sign-up, check email and auth route handlers

**Goal:** bring `/auth/sign-up`, `/auth/check-email`, `/auth/verify`, `/auth/callback` and `/auth/confirm` into line with PG-01: sign-up asks only for the method (Google, email + password, email sign-in link), every new account lands on `/onboarding`, and sign-up requests are rate-limited and ready for Turnstile. This is the first of two prompts. U07b rebuilds `/onboarding` (name, type, workspace name, team size, resume).

**Read first:** mvp-plan unit U07, §2.6, §2.10 (rate limits, analytics), §5.5. PG-01 §4, §5 steps 1–2, §6 (SU-BR-02, -03, -07), §8, §9, §10. `app/auth/actions.ts`, `app/auth/_components/{sign-up-form,email-code-request,google-button,resend-button}.tsx`, `app/auth/{sign-up,check-email,error}/page.tsx`, `app/auth/{callback,confirm}/route.ts`, `lib/auth/{post-auth,schemas,errors}.ts`, `lib/rate-limit.ts`, `lib/analytics.ts`, `lib/env.ts`. Cloudflare Turnstile client docs (explicit render) and Supabase Auth CAPTCHA (`captchaToken` option).

**Starting point:** the sign-up form asks for workspace type, full name and workspace name. They go into user metadata, and `resolvePostAuthPath` creates the workspace from that metadata after confirmation. The name limit is 80 characters. There's no Turnstile and no rate limit on any auth action. A cancelled Google sign-in goes to `/auth/error?reason=oauth`, which links back to sign-in.

**Build:**
- **Sign-up form** (`sign-up-form.tsx`, `signUpSchema`): Google button (when enabled), email, password, **Create account**, then the "Email me a sign-in link" option. The consent line uses the PG-01 copy: "By continuing, you agree to the Terms of Service and Privacy Policy", linking `/terms` and `/privacy`. Those routes stay 404 until SU-AS-02. The link to sign in stays. Remove `kind`, `fullName` and `workspaceName` from the form, the schema and the `signUp` action, which no longer sends `data` metadata.
- **`resolvePostAuthPath`**: drop the create-from-metadata branch. Any member → `safeNext(next)`; anyone with no membership → `/onboarding` (SU-BR-07). `resolveLanding` still waits for U08b.
- **Signed-in user opens `/auth/sign-up`**: they're redirected to `resolvePostAuthPath` (dashboard if they have a workspace, `/onboarding` if not). The check sits behind `<Suspense>` with `connection()`, as `/onboarding` does.
- **Google cancelled or failed during sign-up**: `GoogleButton` passes `from=sign-up` through the callback URL. On a provider error, `/auth/callback` returns to `/auth/sign-up?error=oauth`, which shows "Google sign-in didn't complete. Try again or use email." From sign-in it keeps going to `/auth/error?reason=oauth`.
- **Rate limits** (`lib/rate-limit.ts`, keyed by normalised email and by IP from `x-forwarded-for`): sign-up, sign-in link request, code verify and resend. Limits are named constants in `lib/auth/rate-limits.ts`: 5 per email per 15 min and 20 per IP per 15 min for sends; 10 code attempts per email per 15 min. A hit returns the existing rate-limit copy, which says nothing about whether an account exists.
- **Turnstile behind a flag** (founder, 2026-12-05):
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` goes in `lib/env.ts` and `.env.example`, optional; no key means off.
  - When set, `app/auth/_components/turnstile.tsx` loads Cloudflare's script with `next/script` (no npm dependency). It renders the widget on sign-up and on the sign-in-link request and passes its token as `captchaToken` to `auth.signUp` and `auth.signInWithOtp`.
  - When unset, nothing renders and no token is sent. DEV, CI and tests run that way.
  - Turning it on (Cloudflare site, Supabase CAPTCHA setting, key in staging and production) moves to the beta gate, recorded in `STATE.md` and mvp-plan §6.3.
- **Analytics** (see "Deviations to approve"): `account_created` (method: `password` | `link` | `google`), sent server-side from `/auth/confirm` (`signup`, and `magiclink`/`email` for a first sign-in) and from `/auth/callback`. It's sent only when the account has no membership and no earlier sign-in (`last_sign_in_at` equal to the current sign-in, read from `getUser`). Properties carry IDs only.
- **Check email and verify:** no behaviour change beyond the rate limit. The 60-second cooldown, "Use a different email" and the link and code paths already match PG-01 §5 step 2. Copy is checked against PG-01 §8 ("This link has expired." / "This code has expired." / wrong code).

**Rules to enforce:** SU-BR-02, SU-BR-03, SU-BR-07. PG-01 §8 rows: email already registered, expired link or code, wrong code, resend cooldown, Google cancelled, weak password, signed-in user on sign-up. PG-01 §9 (no account enumeration, rate limits, Turnstile, IDs only in analytics).

**Hard constraints:** CLAUDE.md rules 2 (user-scoped client for auth; the secret key only inside `lib/rate-limit.ts` and the e2e setup), 7, 8, 11 (no new dependency: Turnstile goes through a script tag), 12 (every action Zod-parses and returns a `Result`). DESIGN.md for the sign-up screen, using existing auth components only. No migration.

**Deviations to approve:**
1. **`signup_started` is not sent yet.** PG-01 sends it from the browser, and there's no browser analytics client (`posthog-js` isn't in §2.1). It waits until one is approved; recorded as an open question.
2. **`track()` without a workspace.** `account_created` happens before any workspace exists, and `TrackProps` requires `workspaceId`. `workspaceId` becomes optional when `userId` is given. The event carries no workspace group, and `distinctId` is the user ID as today.
3. **Between U07a and U07b, `/onboarding` keeps its current form** (type and workspace name, no "Your name"). A password sign-up made in that window has no full name until U07b adds the field. Nothing is merged in between: both prompts ship on one branch.

**Not in this prompt:** the `/onboarding` rebuild (name field, 60-character workspace name, team size, Freelancer default name, `workspace_created`, idempotent create from the form, SU-AC-04, -05, -06, -11): that's U07b. The Terms and Privacy pages (SU-AS-02). Turning Turnstile on anywhere. Branded emails in Gmail (manual, beta gate). The sign-in page, reset and landing (U08).

**Acceptance:** SU-AC-01 (manual, Google), SU-AC-02, SU-AC-03, SU-AC-07 (routing to `/onboarding`), SU-AC-08, SU-AC-09 (manual, Google). SU-AC-10 holds because sign-up no longer takes kind or name input.

**Tests to write and run:**
- Unit `lib/auth/schemas.test.ts`: the sign-up schema accepts email + password only and ignores extra keys.
- Unit `app/auth/_components/turnstile.test.tsx`: renders nothing without a site key.
- Integration `lib/auth/post-auth.int.test.ts` (DEV): a user with no membership → `/onboarding`, even with old `kind` and `workspace_name` metadata (no workspace created); a member → `next` or `/dashboard`.
- Integration: the auth rate limits refuse the sixth send for one email in the window.
- End-to-end `tests/e2e/auth/sign-up.spec.ts` (new helper `tests/e2e/helpers/auth-admin.ts` with `generateLink`, DEV only):
  - Password sign-up → check email → confirmation link → `/onboarding`. Before confirming, `/onboarding` sends the user to sign in (SU-AC-02).
  - Sign-in-link sign-up → `/onboarding` (SU-AC-03).
  - Sign-up with an existing confirmed email shows the same check-email screen, and the user's `confirmation_sent_at` is unchanged (SU-AC-08).
  - Confirm, then sign out, then sign in again → `/onboarding` (SU-AC-07).
  - A signed-in user with a workspace opening `/auth/sign-up` → `/dashboard`.
  - `/auth/sign-up?error=oauth` shows the Google message.
  - axe on sign-up and check email; 360 px.
- Manual: Google sign-up (SU-AC-01) and Google with an existing password email (SU-AC-09), once the Google provider is on.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/auth

**Report back:** files changed · migrations added (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**As built (2026-12-05):**
- New: `lib/auth/{rate-limits,account-created}.ts`, `app/auth/_components/turnstile.tsx`, `tests/e2e/helpers/auth-admin.ts`, `tests/e2e/auth/sign-up.spec.ts`, and tests `lib/auth/{rate-limits,account-created}.test.ts`, `lib/auth/{rate-limits,post-auth}.int.test.ts`, `app/auth/_components/turnstile.test.tsx`. Changed: `app/auth/{actions.ts,sign-up/page.tsx,callback/route.ts,confirm/route.ts}`, `app/auth/_components/{sign-up-form,email-code-request,google-button}.tsx`, `lib/auth/{post-auth,schemas,errors}.ts`, `lib/analytics.ts`, `lib/env.ts`, `.env.example`, `.env.test.example`. No migration.
- Changes from the draft:
  - **`signup_method` metadata.** A new account made from a sign-in link gets the "confirm sign-up" email (`type=signup`), the same as a password account, so `/auth/confirm` can't tell them apart. `signUp` and the account-creating `requestEmailLink` save `signup_method` (`password` / `link`) in user metadata, and `account_created` reads it. It's used for analytics only; no name or workspace goes into metadata.
  - **End-to-end tests and DEV email** (founder, 2026-12-05). DEV still sends auth email through Supabase's built-in service, which answered `over_email_send_rate_limit` after a few sends. New accounts in the tests come from `generateLink`, which sends nothing; the page's own send for a new address runs only with `E2E_AUTH_EMAIL=true`, once DEV or staging has custom SMTP (beta gate). The existing-email test (SU-AC-08) does submit through the page, because Supabase sends nothing for a known address.
  - **Each test sends its own random `x-forwarded-for`,** so the app's per-IP limits don't carry over between tests.
  - **`tests/e2e/ui/segmented-control.spec.ts` now tests the gallery's switch,** because sign-up no longer has one.
  - Added a `check-email` test (address, cooldown, "Use a different email", axe).
  - `account_created` treats a sign-in as account creation when it comes within 30 s of the email confirmation (`isFirstSignIn`).
- Follow-ups: when Turnstile is switched on, Supabase CAPTCHA also covers password sign-in, forgot password and resend, so those need tokens first (recorded in mvp-plan §6.3). `signup_started` waits for a browser analytics client (open question). Email templates ignore `RedirectTo`, so `next` doesn't survive an emailed link (existing; U08).
- Results: typecheck and lint clean. `pnpm test` (38 files, 472 tests), `pnpm test:int` (5 files, 20), `pnpm db:test` (12 files, 243, DEV) and `pnpm test:e2e` (32 tests: desktop and 360 px) passed. Google sign-up (SU-AC-01, SU-AC-09) is a manual check and was not run, because the Google provider is off. The `E2E_AUTH_EMAIL=true` path was not run, because DEV has no custom SMTP.
