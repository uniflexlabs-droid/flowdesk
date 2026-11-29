# Task: sign in and sign up for FlowDesk (Supabase Auth)

You are building authentication for FlowDesk. Read this whole file before writing code. Work through the steps in order and stop at each **Checkpoint** to report what you did and which checks passed or could not run.

## 0. Read first

1. `CLAUDE.md`, `AGENTS.md`, `DESIGN.md` (sections 0, 1, 2, and "Login" in section 4).
2. The login screen in `docs/design/flowdesk-workspace-prototype.html`: the `#login` markup and the `/* ---------- login ---------- */` CSS block. Read it for values only; do not copy the markup or JS.
3. Next.js 16 docs in `node_modules/next/dist/docs/01-app/`:
   - `02-guides/authentication.md`
   - `02-guides/authentication-with-cache-components.md` (`cacheComponents` is on, so session reads must sit behind `<Suspense>`)
   - `02-guides/forms.md`
   - `03-api-reference/03-file-conventions/proxy.md` (the file is `proxy.ts` and exports `proxy`)
4. Load the `supabase` skill and the `supabase-postgres-best-practices` skill before any schema, RLS, auth or migration work.

## 1. Decisions already made

| Topic | Decision |
|---|---|
| Sign-in methods | Email and password, and passwordless email (one email with both a magic link and a 6-digit code). Google OAuth is built now but **hidden** until `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`, because the Google provider is not configured in Supabase yet. |
| Sign-up | Creates the auth user, a profile, a workspace (kind `business` or `freelancer`) and an `owner` membership. |
| Who can sign up | Business owners and freelancers only. Clients and team members are invite-only; there is no public sign-up for them. Invites are out of scope here. |
| Email confirmation | Required. Use Supabase's built-in mailer for now (it is rate-limited); custom SMTP comes before launch. |
| Design prerequisite | Restyle only the components auth uses (step 2). The rest of DESIGN.md Task 1 stays open. |
| "Keep me signed in" | Leave it out. Supabase SSR sessions persist through refresh tokens, so the checkbox would be a promise the app cannot keep. |
| Prototype demo-accounts note | Leave it out. |
| Routes | Everything lives under `/auth/*`, which `lib/middleware.ts` already treats as public. |

## 2. Current state (verified)

- Present: `@supabase/ssr`, `@supabase/supabase-js`, `zod` 4, `react-hook-form`, `@hookform/resolvers`, `sonner`, `server-only`, `lucide-react`.
- Present: `lib/client.ts` (browser), `lib/server.ts` (server, async), `lib/middleware.ts` (`updateSession` using `getClaims()`).
- Present: `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL`.
- Present: `.env.test.local` with `TEST_USER_A_EMAIL`, `TEST_USER_A_PASSWORD`, `TEST_USER_B_EMAIL` and `TEST_USER_B_PASSWORD`. Both users exist in the dev project and are confirmed. Never print these values.
- I set up the dev dashboard (URL configuration, email settings, email templates) by hand. You cannot see the dashboard, so before testing any email flow in step 8, ask me to confirm that the confirm-sign-up, magic-link and reset-password templates link to `{{ .SiteURL }}/auth/confirm?token_hash=...`. If they still use the default `{{ .ConfirmationURL }}`, the links skip `/auth/confirm`, and no session cookie is set.
- Not done: the Google provider. Supabase rejects Google sign-in until it is enabled, so keep the button hidden (see section 1).
- `.gitignore` has `.env*`, which also ignores `.env.example` and `.env.test.example`. Step 1 fixes this.
- Missing: root `proxy.ts`, so `updateSession` never runs.
- Missing: `supabase/` directory (no `config.toml`, migrations or tests). The Supabase CLI (2.114) is installed globally.
- **No Docker, by decision.** There is no local Supabase stack. Do not run `supabase start`, `supabase db reset` (local), `supabase test db`, `db diff`, `db lint` or `gen types --local`. All database work targets the hosted **development** project that the CLI is linked to (`flowdesk-dev`). Before any `supabase db push`, run `supabase projects list` and confirm the linked project is dev; if it is not, stop and ask. Never push to or test against production.
- Missing: `<Toaster />` in `app/layout.tsx`. The metadata still says "Create Next App".
- Missing: `package.json` scripts `typecheck`, `test`, `db:test` and `db:types`, and any test runner.
- Missing: `public/brand/` (no logo yet).
- Not restyled: every component in `components/ui/`.

## 3. Folder structure to create

```
proxy.ts                                   NEW   calls updateSession(request); matcher excludes static assets
.env.example                               NEW   the three public env vars, no values
.env.test.example                          NEW   test user emails and passwords, no values (real ones go in git-ignored .env.test.local)
vitest.config.ts                           NEW
app/
  layout.tsx                               EDIT  real metadata; mount <Toaster /> (restyled)
  auth/
    layout.tsx                             NEW   split-screen shell: hero left, centred card right
    _components/
      auth-hero.tsx                        NEW   dot grid, colour tiles, headline, module pills, India footer line
      auth-card.tsx                        NEW   title + sub line + children
      role-switch.tsx                      NEW   segmented "Workspace / Client" (sign-in page only)
      login-form.tsx                       NEW   email + password
      sign-up-form.tsx                     NEW
      email-code-request.tsx               NEW   "Email me a sign-in link" (sends link + code)
      verify-code-form.tsx                 NEW   6-digit code entry
      forgot-password-form.tsx             NEW
      update-password-form.tsx             NEW
      google-button.tsx                    NEW
      password-field.tsx                   NEW   show/hide toggle, caps-lock warning, strength hint
      form-alert.tsx                       NEW   inline banner: error / success / info, role="alert"
      resend-button.tsx                    NEW   60 s cooldown with a visible countdown
      auth-notice.tsx                      NEW   reads ?notice= and shows a toast once, then cleans the URL
      divider.tsx                          NEW   "or"
    actions.ts                             NEW   server actions (sign in, sign up, OTP, reset, update, sign out, resend)
    login/page.tsx                         NEW
    sign-up/page.tsx                       NEW
    check-email/page.tsx                   NEW   ?email=&reason=signup|link|reset
    verify/page.tsx                        NEW   ?email=  code entry
    forgot-password/page.tsx               NEW
    update-password/page.tsx               NEW   needs a recovery session
    confirm/route.ts                       NEW   GET: verifyOtp({ type, token_hash }) for signup, magic link, recovery, email change
    callback/route.ts                      NEW   GET: exchangeCodeForSession(code) for Google
    error/page.tsx                         NEW   ?reason=expired|used|oauth|unknown
  onboarding/
    page.tsx                               NEW   for users with no workspace (Google or magic-link sign-ups)
    _components/workspace-form.tsx         NEW
    actions.ts                             NEW
  (app)/
    dashboard/page.tsx                     NEW   placeholder only: workspace name, "Signed in as", sign-out button (behind Suspense)
components/
  ui/                                      EDIT  restyle button, input, label, checkbox, tabs, sonner, card
                                           ADD   input-otp, alert (restyle immediately after adding)
  flowdesk/
    brand-lockup.tsx                       NEW   logo from public/brand if present, else text wordmark "uniflex.lab" | FlowDesk
lib/
  client.ts / server.ts                    keep as they are
  middleware.ts                            EDIT  path rules (see step 4)
  auth/
    schemas.ts                             NEW   Zod schemas shared by client and server
    errors.ts                              NEW   Supabase AuthError code -> human copy
    redirect.ts                            NEW   safeNext(): allow only same-origin relative paths
    post-auth.ts                           NEW   resolvePostAuthPath(): workspace check and auto-create
    site-url.ts                            NEW   NEXT_PUBLIC_SITE_URL with localhost fallback in dev
    *.test.ts                              NEW   Vitest unit tests
  database.types.ts                        GEN   pnpm db:types
supabase/
  config.toml                              GEN   supabase init (auth settings live in the dashboard, not here)
  migrations/<timestamp>_identity_and_workspaces.sql   NEW
tests/
  rls/identity.test.ts                     NEW   Vitest cross-tenant tests against the dev project
  rls/helpers.ts                           NEW   signs in the two test users with supabase-js
public/
  brand/google.svg                         NEW   Google "G" mark as a file (keeps hex colours out of .tsx)
```

Do not move `lib/client.ts`, `lib/server.ts` or `lib/middleware.ts`; `CLAUDE.md` documents those paths.

## 4. Steps

### Step 1: tooling

- Add the scripts:
  - `"typecheck": "tsc --noEmit"`
  - `"test": "vitest run --exclude tests/rls/**"` (unit tests only, no network)
  - `"db:test": "vitest run tests/rls"` (cross-tenant tests against the dev project)
  - `"db:types": "supabase gen types typescript --linked > lib/database.types.ts"`
- Add `vitest` and `dotenv` as dev dependencies with a minimal `vitest.config.ts` (node environment, `@/` alias). The `tests/rls` run loads `.env.local` and `.env.test.local`.
- Add `.env.test.example` with the same four variable names as `.env.test.local` and no values. Do not edit `.env.test.local`. The tests never use the secret (service-role) key.
- Add `!.env*.example` to `.gitignore` directly below the `.env*` line, so the example files are committed while real env files stay ignored. Check this with `git check-ignore`.
- `.env.example` lists `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`, with no values. Tell me to add `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` to `.env.local`. Never print or commit real values.
- Run `supabase init` if `supabase/` does not exist. Do not run `supabase link` or `supabase login` yourself; ask me to (they are interactive).

**Checkpoint 1.**

### Step 2: restyle the components auth uses

Follow DESIGN.md 1.4 exactly for Button (all variants, sizes including `lg`), Input, Label, Checkbox, Tabs (segmented pill), Card (no shadow), and Sonner (black pill, bottom centre, about 2.4 s). Add `input-otp` and `alert` with `pnpm dlx shadcn@latest add` and restyle both in the same step:

- `alert` gets tones that reuse the badge palette: `error` (coral fill at low strength, `bad-ink` icon, ink text), `success` (lime), `info` (sky).
- `input-otp` slots look like Input (`rounded-input`, 1.5px `line-strong` border, ink border on focus), with mono digits.

Put variants in `cva`, not in call-site classes. No `dark:` classes and no hex in `.tsx`. Mount `<Toaster />` in `app/layout.tsx` and replace the metadata with title "FlowDesk" and a one-line description.

Do not tick DESIGN.md 1.4. Under it, add a note listing which components are restyled.

**Checkpoint 2.**

### Step 3: database (one migration)

Use the Supabase skills. One migration, `identity_and_workspaces`:

- `public.workspaces`: `id uuid pk default gen_random_uuid()`, `name text not null check (char_length(name) between 2 and 80)`, `kind` enum `workspace_kind` (`business`, `freelancer`), `created_by uuid not null references auth.users on delete restrict`, `created_at timestamptz not null default now()`. This is the tenant root; its `id` is the `workspace_id` other tables use.
- `public.workspace_members`: `workspace_id uuid not null references workspaces on delete cascade`, `user_id uuid not null references auth.users on delete cascade`, `role` enum `workspace_role` (`owner`, `admin`, `member`, `client`), `created_at`, primary key `(workspace_id, user_id)`, index on `user_id`.
- `public.profiles`: `id uuid pk references auth.users on delete cascade`, `full_name text`, `avatar_url text`, `created_at`, `updated_at`. **This is the one table without `workspace_id`**, because a person can belong to several workspaces. Write that reason in a SQL comment.
- Trigger `on_auth_user_created` (security definer, `set search_path = ''`): insert the profile, taking `full_name` from `raw_user_meta_data->>'full_name'`, falling back to `->>'name'` (Google).
- `private.is_workspace_member(ws uuid, roles workspace_role[] default null) returns boolean`: security definer, stable, `set search_path = ''`, uses `(select auth.uid())`. Do not expose the `private` schema through the Data API.
- RPC `public.create_workspace(p_name text, p_kind workspace_kind) returns uuid`: security definer, `set search_path = ''`. It raises if `auth.uid()` is null, validates the name, and inserts the workspace and the `owner` membership in one transaction. `revoke execute ... from public, anon; grant execute ... to authenticated`.
- RLS is enabled on all three tables and denies by default:
  - `workspaces`: select if member. No insert, update or delete policies; creation happens only through the RPC.
  - `workspace_members`: select if the caller is a member of the same workspace. No write policies yet.
  - `profiles`: select own row or rows of people who share a workspace; update own row only (`full_name`, `avatar_url`).
- Every policy uses the `to authenticated` role and the `(select auth.uid())` pattern.

Apply it with `supabase db push` after confirming the linked project is dev (see section 2). A migration that has been pushed is never edited; fix mistakes with a new migration.

Cross-tenant tests in `tests/rls/identity.test.ts`, written with Vitest and supabase-js using the publishable key, exactly as the app queries. `helpers.ts` signs in test users A and B (a separate client per user), and in `beforeAll` each user calls `create_workspace` if they have no workspace yet, so the tests can run repeatedly. Check that:

- user A cannot select workspace B, its members, or user B's profile;
- an anon client sees no rows in any of the three tables;
- `create_workspace` makes the caller `owner` and fails for anon;
- a direct insert into `workspaces` or `workspace_members` is denied;
- user A cannot update user B's profile.

If `.env.test.local` is missing, the tests fail with a clear message telling me which variables to add. They do not skip silently.

Then run `pnpm db:test` and `pnpm db:types`.

**Checkpoint 3.**

### Step 4: proxy and route rules

- Root `proxy.ts`: `export async function proxy(request: NextRequest) { return await updateSession(request) }`, with a `config.matcher` that skips `_next/static`, `_next/image`, `favicon.ico` and image extensions.
- Edit `lib/middleware.ts`, changing only the code after `getClaims()` (no code between `createServerClient` and `getClaims()`):
  - Unauthenticated user on a protected path: redirect to `/auth/login?next=<original path + search>`.
  - Authenticated user on `/auth/login`, `/auth/sign-up`, `/auth/forgot-password` or `/auth/verify`: redirect to `/dashboard`.
  - Always reachable: `/auth/confirm`, `/auth/callback`, `/auth/update-password`, `/auth/error`, `/auth/check-email`.
  - Any new response must copy cookies from `supabaseResponse`, as the comment in the file explains.
- Proxy is only an optimistic check. Every page and server action that needs a user verifies it again on the server with `getClaims()` (never `getSession()` on the server).

**Checkpoint 4.**

### Step 5: auth library (`lib/auth/`)

- `schemas.ts`, with Zod 4 schemas used by react-hook-form on the client and re-parsed in every server action:
  - `email`: trim, lowercase, valid email, max 254.
  - `password` (sign-up and update): 8 to 72 characters, at least one letter and one number. This matches the Supabase setting, so the server never rejects what the client accepted.
  - `fullName`: 2 to 80 characters after trimming.
  - `workspaceName`: 2 to 80 characters.
  - `kind`: `business` or `freelancer`.
  - `code`: exactly 6 digits.
  - `next`: optional string.
  - On update-password, `confirmPassword` must match.
- `errors.ts` maps `AuthError.code` (and status 429) to copy. At least: `invalid_credentials`, `email_not_confirmed`, `user_already_exists`, `weak_password`, `over_email_send_rate_limit`, `over_request_rate_limit`, `otp_expired`, `email_address_invalid`, `same_password`, `session_not_found`, `validation_failed`, `signup_disabled`, network failure, and unknown. Each entry names its target: `form` (banner) or a specific field.
- `redirect.ts`: `safeNext(value, fallback = "/dashboard")` accepts only paths that start with `/` and not `//` or `/\`, and never returns an `/auth/*` path. This prevents open redirects.
- `post-auth.ts`: `resolvePostAuthPath(supabase, next)`:
  1. If the user is a member of a workspace, return `safeNext(next)`.
  2. Otherwise, if `user_metadata` has `kind` and `workspace_name` (email sign-up), call `create_workspace` once and return `/dashboard`.
  3. Otherwise return `/onboarding`.
- Unit tests for `schemas`, `errors` and `safeNext` (including `//evil.com`, `/\evil.com`, `https://evil.com` and `/auth/login`).

**Checkpoint 5.**

### Step 6: route handlers

- `app/auth/confirm/route.ts` (GET): read `token_hash`, `type` and `next`, then call `supabase.auth.verifyOtp({ type, token_hash })`.
  - `recovery` goes to `/auth/update-password`.
  - `email_change` goes to `/dashboard?notice=email-changed`.
  - `signup` and `email` go through `resolvePostAuthPath`, with `?notice=email-confirmed` (sign-up) or `?notice=signed-in` (magic link).
  - On failure, go to `/auth/error?reason=expired|used|unknown`.
- `app/auth/callback/route.ts` (GET): handle `error` and `error_description` from Google first (`/auth/error?reason=oauth`). Otherwise `exchangeCodeForSession(code)` and then `resolvePostAuthPath`. Build redirects from `request.nextUrl.origin`.
- Both handlers build their redirect response so the auth cookies set by the server client are kept.

**Checkpoint 6.**

### Step 7: pages and forms

The layout follows DESIGN.md "Login" and the prototype CSS: split screen (`1.1fr 1fr`), left `surface-2` with a dot grid (inline SVG background in CSS, using a token colour), the colour tile cluster, the hero headline with the black-to-grey gradient on the first phrase and a lilac highlight on "the work.", the sub line, module pills, and the footer line. The right side is a centred card, max 400px, with 22px gaps. Below 980px the hero is hidden or collapses to a short top band, and the form comes first. Keep the 16px minimum gutter and safe-area insets.

Every form uses react-hook-form with `zodResolver`, submits to a server action (`useActionState` or a `startTransition` call), and shows the states in section 5.

**`/auth/login`**
- Title "Welcome back". The sub line follows the role switch: "Sign in to your workspace" or "Sign in to your client portal".
- Role switch (Workspace / Client) only changes copy and emphasis. Client puts "Email me a sign-in link" first and hides the sign-up link ("Your workspace sends you an invite. There is nothing to sign up for."). It never decides access; access comes from `workspace_members.role`.
- Fields: email, password (with the "Forgot password?" link on the label row). Primary button "Sign in" with the arrow icon.
- Then "or", "Continue with Google" (outline, `lg`), "Email me a sign-in link" (outline, `lg`), and "New to FlowDesk? Create an account".
- The Google button, on this page and on sign-up, renders only when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"`. With the flag off, the layout has no gap and shows no "coming soon" text. The callback route and the onboarding path are still built, so turning the flag on is the only change needed later.
- Preserve `next` through every path: email, Google (`redirectTo` = `/auth/callback?next=`) and magic link (`emailRedirectTo` = `/auth/confirm?next=`).
- If `?reason=session-expired` is present, show an info banner: "Your session ended. Sign in again to continue."

**`/auth/sign-up`**
- Title "Create your workspace", sub line "Free to start. No card needed." (change this if pricing says otherwise).
- Segmented choice "I run a business" / "I'm a freelancer", stored as `kind`.
- Fields: full name (`autocomplete="name"`), work email, password with a strength hint, and workspace name (label "Business name" or "Studio or trading name" depending on `kind`).
- Then a consent line: "By creating an account you agree to the Terms and Privacy policy", with links to `/terms` and `/privacy` (those pages are out of scope; the links may 404 for now, so leave a TODO).
- Button "Create account". Google and the magic link are also offered below "or". New Google users land on `/onboarding`.
- Server action: `signUp({ email, password, options: { emailRedirectTo, data: { full_name, kind, workspace_name } } })`.
- With confirmation on, Supabase returns a user with an empty `identities` array when the email already exists. Treat that exactly like success: go to `check-email` and do not reveal that the account exists.

**`/auth/check-email`**
- Mail icon. Title "Check your email". Text: "We sent a link to {email}. It expires in 1 hour." (or 15 minutes for codes, matching the dashboard setting).
- Buttons: "Resend email" (60 s cooldown), "Enter a code instead" (for the link reason, goes to `/auth/verify?email=`), and "Use a different email".
- Help text: "Can't find it? Check spam or promotions."

**`/auth/verify`**
- A 6-digit `input-otp` with `autocomplete="one-time-code"` and `inputMode="numeric"`. Pasting a code fills every slot, and the form submits automatically on the sixth digit.
- Calls `verifyOtp({ email, token, type: "email" })`, then `resolvePostAuthPath`.
- "Resend code" with a cooldown.

**Email sign-in link (from login)**
- `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } })`.
- Always show the check-email screen, even when Supabase says no account exists, so the screen does not reveal which emails have accounts.

**`/auth/forgot-password`**
- Email field. `resetPasswordForEmail(email, { redirectTo: <site>/auth/confirm?next=/auth/update-password })`.
- Always show "If an account exists for {email}, we've sent a reset link."

**`/auth/update-password`**
- Server-side: if there is no session, redirect to `/auth/error?reason=expired`.
- Fields: new password and confirm. On success, sign out other sessions (`signOut({ scope: "others" })`) and redirect to `/dashboard?notice=password-updated`.
- `same_password` shows as a field error.

**`/auth/error`**
- Plain copy per reason, plus one action:
  - expired: "This link has expired. Request a new one."
  - used: "This link was already used. Sign in instead."
  - oauth: "Google sign-in was cancelled or failed. Try again."
  - unknown: "Something went wrong. Try again."
- Never show raw Supabase error text.

**`/onboarding`**
- Server-side: require a session. If the user already has a membership, redirect to `/dashboard`.
- The form has kind and workspace name, prefilled from metadata or the Google name. The server action checks the session first, validates with Zod, then calls the `create_workspace` RPC.

**`/(app)/dashboard`** (placeholder only)
- The session read sits behind `<Suspense>`. It shows the workspace name and "Signed in as {email}", plus a sign-out button.
- Sign-out is a form posting to a server action that calls `signOut({ scope: "local" })`, then redirects to `/auth/login?notice=signed-out`.

Every server action in this task returns a typed result `{ ok: true, ... } | { ok: false, formError?: string, fieldErrors?: Record<string, string> }`. Actions do not throw for expected failures. They redirect only on success. Pre-session actions (sign in, sign up, OTP, reset) have no session to check; every other action checks the session first, as `CLAUDE.md` requires. The service-role key is not used anywhere in this task.

**Checkpoint 7.**

### Step 8: verify

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm db:test`, and report each result honestly.
- The built-in mailer allows only a few emails an hour. Plan the email flows so you trigger as few sends as possible, and use `+` aliases of the test inbox for new sign-ups. If you hit the limit, report it rather than retrying.
- Start `pnpm dev` (with the `run` skill) and walk every row of the state matrix in section 5 at desktop width and at 375px. Report which rows you checked, how, and which you could not check.
- Google cannot be tested end to end yet. Check that the button is hidden with the flag off and visible with it on, and that `/auth/callback?error=access_denied` lands on the friendly error page. Report the full Google flow as not checked.
- `/onboarding` is normally reached through Google. Test it by signing in as a user who has no workspace.
- Run the DESIGN.md 1.7 grep checks on the files you touched.

## 5. State matrix (all must exist)

How feedback appears:

- **Field errors** show under the field in 12px `bad-ink`, with `aria-invalid` and `aria-describedby`. Validate on blur, then on every change once the field has shown an error.
- **Form errors** use the `alert` banner at the top of the card with `role="alert"`, and focus moves to it.
- **Success after a redirect** uses a toast, through `?notice=` read by `auth-notice.tsx`.
- **Loading** disables the button, which shows a spinner and changes its label ("Signing in…"). Inputs become read-only, the form gets `aria-busy`, and double submits are blocked.

| Situation | Where | Copy (sentence case, no emoji) |
|---|---|---|
| Required field empty | field | "Enter your email" / "Enter your password" / "Enter your name" |
| Invalid email | field | "Enter a valid email, like name@company.in" |
| Weak password | field | "Use at least 8 characters with a letter and a number" |
| Passwords differ | field | "Passwords don't match" |
| Wrong email or password | form | "That email and password don't match. Try again or reset your password." |
| Email not confirmed | form + action | "Confirm your email first. We can send the link again." plus a "Resend" button |
| Too many attempts (429) | form | "Too many attempts. Wait a minute and try again." |
| Email send rate limit | form | "We've sent a few emails already. Try again in a few minutes." |
| Code wrong or expired | field | "That code didn't work. Check it or send a new one." |
| Same password on reset | field | "Choose a password you haven't used here before" |
| Offline | form (info) | "You're offline. Check your connection and try again." (`navigator.onLine` plus fetch failure) |
| Unknown or server error | form | "Something went wrong on our side. Try again." (log the details on the server, never show them) |
| Google cancelled or failed | /auth/error | "Google sign-in was cancelled or failed. Try again." |
| Link expired or used | /auth/error | see step 7 |
| Session expired | login banner | "Your session ended. Sign in again to continue." |
| Sign-up success | check-email | "Check your email" screen |
| Email confirmed | toast | "Email confirmed. Welcome to FlowDesk." |
| Magic link or code sign-in | toast | "You're signed in" |
| Reset email requested | inline success | "If an account exists for {email}, we've sent a reset link." |
| Password updated | toast | "Password updated" |
| Signed out | toast | "Signed out" |
| Resend clicked | toast + cooldown | "Sent. Check your inbox." Then "Resend in 0:59" |
| Workspace created | toast | "Your workspace is ready" |
| Caps lock on (password) | hint | "Caps lock is on" |
| Already signed in, visits /auth/login | redirect | to `/dashboard` |

## 6. Accessibility and UX rules

- Every input has a visible `<label>`. Placeholders are only examples, never the label.
- Use the right `autocomplete` values: `email` / `username`, `current-password`, `new-password`, `name`, `organization`, `one-time-code`.
- On a failed submit, focus the first invalid field.
- Controls are at least 44px tall on touch. Use the `lg` button size on auth screens.
- The password toggle is a button with `aria-label` "Show password" or "Hide password" and `aria-pressed`.
- `prefers-reduced-motion` is already handled in `globals.css`. Do not add extra animation beyond DESIGN.md's view fade.
- Never send the user into a dead end: every screen has a way back to sign in.
- Email is trimmed and lowercased before every call.

## 7. Security rules

- Re-validate every input with Zod on the server. Use `safeNext` for every redirect target.
- Do not reveal whether an email has an account (sign-up, magic link, forgot password).
- Use `getClaims()` on the server, not `getSession()`. Do not use the service-role key.
- Do not log passwords, codes or tokens. Server logs may include the error code and a hashed or truncated email.
- The browser never sends roles or workspace IDs that the server trusts. The workspace is created only by the RPC, as `auth.uid()`.

## 8. Out of scope

Invites (team and client), the client portal, workspace switching, profile and settings pages, account deletion, CAPTCHA, MFA, custom SMTP, Terms and Privacy pages, and the rest of DESIGN.md Task 1 (StatusPill, `/styleguide`, other components). Note anything you find that belongs to these, but do not build it.

## 9. Final report

List:

- files created and changed;
- migration name;
- check results (pass, fail with output, or could not run and why);
- state matrix rows verified;
- anything I must do in the Supabase or Google dashboards before a flow works.
