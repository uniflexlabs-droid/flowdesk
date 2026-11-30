# ADR-0001: Stack

**Status:** Accepted · 2026-11-29

## Context

One builder working with Claude Code, five weeks to a beta, Indian customers, data that should stay in India.

## Decision

- Next.js 16 (App Router) and React 19 on Vercel, functions in `bom1` (Mumbai). TypeScript strict with `noUncheckedIndexedAccess`. pnpm.
- Supabase (Postgres, Auth, Storage, Realtime) in `ap-south-1` (Mumbai) through `@supabase/ssr`.
- Tailwind v4 and shadcn/ui on Base UI (Nova preset), restyled to `DESIGN.md`.
- Zod 4, React Hook Form, TanStack Table, dnd-kit, date-fns (time zones through `Intl.DateTimeFormat`; `@date-fns/tz` dropped in U03b, see STATE.md 2026-11-30), Tiptap, `@react-pdf/renderer`, `qrcode`.
- Inngest for jobs, Resend + React Email for app email, PostHog for analytics (IDs only), Sentry for errors.
- Tests: Vitest, React Testing Library, Playwright with axe. Database tests are Vitest against the hosted DEV project (ADR-0008).

The installed versions are pinned in `package.json`. The full table, with what each is used for, is mvp-plan §2.1.

Toolchain pinned in U01a (2026-11-29): `@sentry/nextjs` 11.20.0 (runtime); dev only: `@playwright/test` 1.65.1, `@axe-core/playwright` 4.14.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `jsdom` 31.0.1, `@vitejs/plugin-react` 6.3.0, `eslint-plugin-boundaries` 7.4.5, `prettier` 3.10.1, `prettier-plugin-tailwindcss` 0.8.1.

## Consequences

- Framework APIs differ from training data: Next.js docs are read from `node_modules/next/dist/docs/`, Supabase practice from the vendor skills.
- Any runtime dependency outside mvp-plan §2.1 needs the founder's approval.
