# U05: Email and background jobs

**Goal:** reliable email and background work that can be tested locally. App email goes through an `EmailSender` port and an idempotent `email/send` job; in development and tests it lands in a capture outbox instead of being sent. One prompt.

**Read first:** mvp-plan unit U05, §2.1 (Inngest, Resend + React Email, Supabase Auth through Resend SMTP), §2.2 (environments), §2.6 (admin client), §2.10 (Sentry, logging), §2.11, §2.12, §5.1 and the "Background job" row of the test table. The existing `lib/env.ts`, `lib/admin.ts`, `lib/logger.ts`, `lib/observability/sentry.ts`, `lib/result.ts`, `lib/errors.ts`, `lib/brand.ts`, `app/auth/confirm/route.ts`, `vitest.config.mts`, `supabase/config.toml`, `DESIGN.md` (colour and type tokens for the email layout). The Inngest, `@inngest/test`, Resend and React Email docs for the installed versions.

**Starting point:** no Inngest, Resend or React Email. `test:int` only collects `modules/*/application/**/*.int.test.ts`. Auth email links already land on `/auth/confirm?token_hash=…&type=…` (signup, email, magiclink, recovery, email_change), and `/auth/verify` takes the 6-digit code. Supabase still sends auth email with its built-in sender and default templates. Only DEV exists: staging is deferred (STATE 2026-11-29), and production is a beta-gate item. Q-05 is deferred to U08–U09 (founder, 2026-12-03), so U05 uses one site URL, `NEXT_PUBLIC_SITE_URL`.

**Dependencies (planned in §2.1; confirming the packages):**
- Runtime: `inngest`, `resend`, `@react-email/components` (includes `render`).
- Dev: `@inngest/test` (the plan's "Inngest's test helpers"), `concurrently` (so `pnpm dev` starts Next and the Inngest dev server together). The dev server itself, `inngest-cli`, runs through `pnpm dlx` at a pinned version, not as a dependency (see below).

**Build:**
- **Environment (`lib/env.ts`, `.env.example`):** server variables `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` (both optional; Inngest's dev mode needs neither), `RESEND_API_KEY`, `EMAIL_FROM` (default `FlowDesk <notify@…>` from `lib/brand.ts` and the domain once verified), and `EMAIL_TRANSPORT` (`capture` | `resend`). The default is `capture` outside production and `resend` in production. Nothing new is required at startup, so CI builds and previews keep running before the Resend account exists. A `resend` send without a key fails as `EXTERNAL` (§2.10). It never fails silently.
- **`lib/email/`** (`server-only`):
  - `sender.ts`: the `EmailSender` port. `send({ to, subject, html, text, from?, replyTo?, idempotencyKey }) → Result<{ id }>`.
  - `resend.ts`: the Resend adapter. It passes the idempotency key to Resend's idempotency header and maps Resend errors to `EXTERNAL`.
  - `capture.ts`: the capture adapter. It writes `tests/.outbox/<safe-key>.json` (to, from, replyTo, subject, html, text, sentAt). A key that already exists is not written again and returns the first `id`. `tests/.outbox/` is git-ignored.
  - `index.ts`: `getEmailSender()` picks the adapter from `EMAIL_TRANSPORT`, plus `sendEmail(event)`, which emits `email/send` (EM-01: app code uses only these two).
- **`lib/jobs/`:**
  - `client.ts`: the Inngest client (id `flowdesk`), with typed event schemas (Zod) for `email/send`: `{ template, props, to, replyTo?, fromName?, idempotencyKey }`.
  - `functions.ts`: the list served by the route.
  - `send-email.ts`: the `email/send` function. Function-level `idempotency` on `event.data.idempotencyKey`, and the event `id` is set to the key (Inngest's deduplication), so one key sends once (EM-02). Step 1 renders the template (HTML and plain text). Step 2 calls `getEmailSender().send` with the same key, so a retried step can't send twice either. `retries: 4`. `onFailure` reports to Sentry (`captureException`, scrubbed as configured) and logs `email.send_failed` with the key and template, never the address.
  - `sweep-rate-limits.ts`: the follow-up from U04 (F-01). A daily cron (`TZ=Asia/Kolkata 0 3 * * *`) deletes `rate_limits` rows whose `window_start` is more than a day old (the longest allowed window is 86400 s). It uses the admin client, which is allowed in jobs. `rate_limits` has no `workspace_id` (recorded exception). `service_role` already has `delete`, so no migration.
- **`app/api/inngest/route.ts`:** `serve({ client, functions })` for GET, POST and PUT.
- **`emails/`** (React Email):
  - `theme.ts`: colour, radius and font values mirrored from DESIGN.md tokens in one place (see the deviations).
  - `layout.tsx`: the base layout. Studio name in the header (`APP_NAME` when there is none), body slot, footer "Sent with FlowDesk by Uniflex Labs" from `lib/brand.ts`. Light, no images except the wordmark text, no shadows or gradients.
  - `test-email.tsx`: one plain template used to prove the pipeline (AC-01). It isn't linked from any UI.
  - `index.ts`: the template registry (`template` name → component and subject). `render` produces HTML and the plain-text version.
- **Supabase Auth templates (`supabase/templates/`):** `confirmation.html`, `magic-link.html`, `recovery.html`, `email-change.html`. These are hand-written HTML in the same look as `emails/layout.tsx`. Each links to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<signup|magiclink|recovery|email_change>` and shows `{{ .Token }}` where the flow offers the code. Referenced from `supabase/config.toml` (`[auth.email.template.*]` with subjects), and the SMTP block is written commented-out with `env(RESEND_API_KEY)` for when Resend is ready.
- **Local development:** `pnpm dev` runs `next dev` and `inngest-cli dev -u http://localhost:3000/api/inngest` through `concurrently`. `pnpm dev:next` runs Next alone. A short README section explains both, plus where captured emails land.
- **`vitest.config.mts`:** the `int` project also collects `lib/**/*.int.test.ts`.

**Rules to enforce:** EM-01 (no `resend` import outside `lib/email/resend.ts`, enforced by an ESLint `no-restricted-imports` rule with that one file allowed). EM-02. §2.11 (idempotent, retries with backoff, Sentry after the last retry). §2.12 (two channels; a plain-text version for every template; the capture adapter in development and tests).

**Hard constraints:** rule 2 (the admin client only in the sweep job). Rule 7. Rule 8 (no keys or recipient addresses in logs or Sentry). Rule 11 (only the dependencies listed above). No migration.

**Deviations from the plan (to confirm with this work order):**
- **SMTP for staging and production is not configured in U05.** Neither project exists yet. The templates and the SMTP block are in the repo, and switching on SMTP stays on the beta-gate checklist (§6.3, "Resend domain verified … auth emails use custom SMTP"), as does staging. U05's scope line is updated to say so.
- **Applying the auth templates to DEV is a founder action** in the dashboard (Auth › Email templates). Pasting the files is enough. `supabase config push` would also push `config.toml`'s local defaults (`site_url`, `enable_confirmations = false`) over DEV's settings, so I don't run it.
- **Emails use literal colour values and a system font stack.** Email clients don't support CSS variables or `next/font`. The values live only in `emails/theme.ts`, copied from DESIGN.md tokens. DESIGN.md gets a short "Email" note recording this exception to "no hard-coded hex".
- **Job code sits in `lib/jobs/` and `lib/email/`,** because no module owns email infrastructure (the `notifications` module is U37). Module jobs still go in `modules/<x>/jobs/` and register in `lib/jobs/functions.ts`.
- **The rate-limit sweep** comes from U04's follow-up (STATE, U05 row). It isn't in U05's text.

**Changed at build (2026-12-03):**
- **`proxy.ts` skips `/api/inngest`.** At runtime the proxy redirected Inngest's calls to `/auth/login`, so the dev server couldn't register the functions. Inngest calls the route with signed requests and no session, so the matcher now excludes it (`proxy.test.ts`).
- **`inngest-cli` is not a dependency.** As a devDependency it failed CI's `pnpm audit` (high: `tar` and `adm-zip`, which it uses to unpack its binary at install). Overriding `tar` to the patched 8.x breaks its install script (`tar.extract` no longer returns a stream). `pnpm dev` runs `pnpm dlx --allow-build=inngest-cli inngest-cli@1.53.0` instead: nothing lands in the lockfile or on CI. The old `tar` still unpacks Inngest's own release archive on developer machines. `pnpm-workspace.yaml` denies `protobufjs`'s optional install script (pulled in by `inngest`).
- **`pnpm dev:next`** runs Next alone. `pnpm dev` runs both through `concurrently`.
- **The capture adapter's file calls carry `turbopackIgnore`.** Without it, `pnpm build` warned that dynamic file access would trace the whole project into the server bundle.
- **CI's integration step gets `SUPABASE_SECRET_KEY` and `TEST_SUPABASE_URL`.** The sweep test deletes with the secret key, and like the fixtures it refuses to run unless the URL is the test project.
- **The auth templates keep the DEV link form** (`{{ .SiteURL }}/auth/confirm?token_hash=…&type=…`, as set up by hand in prompt 01), so `next` isn't carried through email links. Follow-up for U07/U08 below.
- **Tests added:** `lib/auth/email-templates.test.ts` (each template links to a type `/auth/confirm` handles, and `config.toml` points at it), and lint fixtures for EM-01.

**Not in this prompt:** real templates (invites U11, documents U23+, reminders U33, notifications U37). PDF attachments. Studio sender name and reply-to from workspace settings (U12; the event already carries `fromName` and `replyTo`). Q-05 and portal URLs (U08–U09). Turnstile and rate limits on resend buttons (U07, U08). Resend webhooks for bounces. Any UI.

**Acceptance:** U05-AC-01, U05-AC-02, U05-AC-03.

**Tests to write and run:**
- Unit (`lib/email/*.test.ts`, `emails/*.test.tsx`, `lib/env.test.ts`):
  - The capture adapter writes HTML and text and doesn't write a key twice.
  - The Resend adapter passes the idempotency key and maps errors to `EXTERNAL` (mocked client).
  - `getEmailSender` picks the adapter by environment.
  - The layout renders the studio name, footer and a plain-text version.
  - The new environment variables parse.
- Integration (`lib/jobs/*.int.test.ts`, `@inngest/test`):
  - **AC-01:** running `email/send` with the capture adapter puts one outbox file with HTML and plain text.
  - **AC-02:** running it twice with the same key leaves one file, and the second run doesn't call the adapter's write. Inngest-level idempotency is configured as above; the test engine doesn't enforce it, so the test covers the adapter-level guarantee.
  - **AC-03:** a sender that throws makes the step fail and retry (the test engine reports the retryable error). `onFailure` calls Sentry `captureException` (mocked) and logs without the address.
  - The sweep deletes a row more than a day old and keeps a fresh one, against DEV with the admin client and run-unique keys.
- Runtime: `pnpm dev`, then trigger one test email through the Inngest dev server UI (send event `email/send`), and see it in `tests/.outbox/`. This shows the route registers both functions.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens, so `pnpm test:e2e` isn't needed. `pnpm build` too, to check that the route and the React Email imports bundle.)

**Founder actions:** paste the four templates into Supabase when Resend SMTP is set up. Supabase won't edit templates without custom SMTP, so this moves to the beta gate for DEV too (founder, 2026-12-03). When ready, create a Resend account and verify the domain (beta gate).

**Follow-ups:**
- U07/U08: carry `next` through auth email links (today the template drops `{{ .RedirectTo }}`, so after a sign-in link the user lands on the default page).
- Beta gate: Inngest app keys, Resend domain and SMTP, and templates on staging and production.

**Report back:** files changed · dependencies added · test results (passed / failed / not run) · the runtime check · deviations from the plan · follow-ups.
