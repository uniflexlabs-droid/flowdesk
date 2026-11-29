# ADR-0005: Supabase Auth and sign-in methods

**Status:** Accepted · 2026-11-29

## Context

Indian studios mostly run on Gmail. Invites and the client portal need a passwordless path anyway.

## Decision

- Supabase Auth through `@supabase/ssr` cookies. `proxy.ts` refreshes the session with `getClaims()` and makes no authorisation decisions; pages, route handlers and actions check again.
- Methods: Google, email + password (email confirmation required), and an email sign-in link with a 6-digit code. No phone OTP, no GitHub. Microsoft on request. Apple with the native app.
- One email is one account; Supabase links Google to an existing verified account.
- Only owners sign up. Team members and clients join by invite (7-day expiry, invited email only).
- Sessions last until sign-out or 30 days idle; no "keep me signed in".
- Routes live under `/auth/*` (login, sign-up, check-email, verify, forgot-password, update-password, callback, confirm, error) and `/onboarding`.
- Auth email moves to custom SMTP (Resend) before real users; Supabase's built-in sender is for development only.

Detail: PG-01 (`docs/product/pages/01-signup-and-workspace-setup.md`), PG-02 (`02-sign-in-and-invites.md`).
