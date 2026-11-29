# U01a — Scaffold and toolchain: test runners, env, boundaries, Sentry

**Goal:** every check and all four test layers run locally with one command each, the app refuses to start without its variables, and a forbidden cross-module import fails lint. CI, Vercel and staging follow in U01b.

**Read first:** mvp-plan §0.6, unit U01, §2.1, §2.2, §2.4, §2.10 (Sentry line only), §5.1, §5.5. ADR-0001, ADR-0008. Next guides in `node_modules/next/dist/docs/` for `instrumentation`, `instrumentation-client`, environment variables and `redirect`.

**Starting point (§0.6):** TS strict + `noUncheckedIndexedAccess`, ESLint flat config, `.prettierrc`, Vitest (node only, one config), `tests/rls/` database tests, scripts `dev build typecheck lint test db:test db:types`. Missing: below.

**Build:**
- **Dev dependencies** (all named in §2.1): `@playwright/test`, `@axe-core/playwright`, `@testing-library/react`, `@testing-library/dom`, `jsdom`, `@vitejs/plugin-react`, `eslint-plugin-boundaries`, `prettier` (config exists, package doesn't). **Runtime:** `@sentry/nextjs` (§2.1 "Errors"). Pin exact versions; record them in ADR-0001.
- **Vitest projects** in `vitest.config.mts`:
  - `unit`: node, `**/*.test.ts`, excluding `tests/rls/**` and `**/*.int.test.ts`
  - `component`: jsdom + React plugin, `**/*.test.tsx`
  - `db`: node, `tests/rls/**` (existing tests unchanged)
  - `int`: node, `modules/*/application/*.int.test.ts`, `--passWithNoTests` until U03+
- **Scripts:** `test` = unit + component · `test:int` · `db:test` = db project · `test:e2e` = Playwright. Others unchanged. No `db:reset`.
- **Playwright:** `playwright.config.ts`, `webServer` = `pnpm build && pnpm start`, Chromium, desktop project plus a 360 × 800 project, trace and screenshot kept on failure, output git-ignored. `tests/e2e/helpers/axe.ts`: scan that fails on serious or critical issues.
- **Boundary lint** (§2.4) in `eslint.config.mjs` with `eslint-plugin-boundaries`: elements `app`, `module-index`, `module-internal` (`domain`, `application`, `data`, `components`, `jobs`, `schemas`, `actions`), `components`, `lib`. Rules: another module only through its `index.ts` · `domain/` imports only `domain/`, `lib/money`, `lib/dates` · `lib/` never imports `modules/` · `app/` imports a module's `index.ts` or `components/`. The rule is an error, not a warning.
- **`lib/env.ts`:** a Zod schema for every variable now in use (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_DSN`). Separate server and public parts; public values read as literal `process.env.NEXT_PUBLIC_*` so Next inlines them. Validated at startup through `instrumentation.ts` `register()` and in `next.config.ts` for builds; a failure lists every missing or invalid variable by name, never its value. Replace the `process.env.X!` reads in `lib/client.ts`, `lib/server.ts`, `lib/middleware.ts`, `lib/auth/site-url.ts`, `app/auth/_components/google-button.tsx`. Sentry DSNs are optional: without them Sentry stays off.
- **Sentry:** `instrumentation.ts` (server, edge, `onRequestError`) and `instrumentation-client.ts`, `sendDefaultPii: false`, `beforeSend` and `beforeBreadcrumb` through a pure scrubber `lib/observability/scrub.ts` that removes emails, phone numbers, GSTINs, PANs, rupee amounts and request bodies. No replay, no product events, no source-map upload (deferred to the beta gate, `STATE.md` 2026-11-29).
- **Root page:** `/` redirects to `/auth/login`. The current token check content moves unchanged to `app/(dev)/styleguide/page.tsx` so it isn't lost; U02 builds the gallery from it.
- **Sample tests, one per layer:** `lib/env.test.ts` and `lib/observability/scrub.test.ts` (unit), `components/ui/button.test.tsx` (component), existing `tests/rls/identity.test.ts` (database), `tests/e2e/smoke/root.spec.ts`: `/` lands on the sign-in page, which passes axe at both viewports (end-to-end).
- **Lint fixture (U01-AC-02):** `tests/lint/fixtures/modules/{a,b}/…` and `tests/lint/boundaries.test.ts`, which runs ESLint's Node API on the fixture and expects the boundary error for `modules/a` → `modules/b/data/x`, and none for `modules/a` → `modules/b` (index). Fixtures are excluded from the normal `pnpm lint` and from `tsc`.
- `.env.example` gains the Sentry variables. `.gitignore` gains Playwright output.

**Rules to enforce:** §2.4 dependency rules; §2.2 "fails fast"; §2.10 Sentry scrubbing.

**Hard constraints:** CLAUDE.md rules 7, 8 (never read `.env*.local`; `lib/env.ts` never prints a value), 11 (only the dependencies listed above, all in §2.1). `lib/middleware.ts`: no code between `createServerClient` and `getClaims()`. No `dark:` classes in the moved page.

**Not in this prompt:** GitHub Actions, Vercel project and `bom1`, Supabase staging, `supabase config push`, Sentry source maps and release (deferred to the beta gate). `lib/logger.ts`, request IDs, `Result` (U03). Tokens and styleguide work (U02). `tests/fixtures/factories.ts` (U04). `@testing-library/jest-dom` or `user-event` (not in §2.1).

**Acceptance:** U01-AC-02, U01-AC-03. U01-AC-01 and U01-AC-04 in U01b.

**Tests to write and run:**
- Unit: `lib/env.test.ts` (valid env parses; each missing required variable is named in the error; values never appear in the message), `lib/observability/scrub.test.ts` (each kind of PII removed; IDs kept).
- Component: `components/ui/button.test.tsx` (renders by role and name, fires click, disabled blocks click).
- Database: existing `tests/rls/identity.test.ts` through the new `db` project.
- End-to-end: `tests/e2e/smoke/root.spec.ts`, both viewports, with axe.
- Lint: `tests/lint/boundaries.test.ts`.
- Manual for U01-AC-03: `pnpm dev` with `NEXT_PUBLIC_SUPABASE_URL` unset in the shell fails and names it.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e && pnpm build

**Report back:** files changed · dependencies added with versions · test results (passed / failed / not run) · deviations from the plan · follow-ups for U01b.

**Deviations from the plan, named:** the token check page moves to `app/(dev)/styleguide/` now instead of in U02 (U01 replaces `/`, and U02 would otherwise start from nothing). `prettier` is added as a dev dependency because §0.6 lists it as present but it isn't installed.

**Found while building:** `.prettierrc` also needs `prettier-plugin-tailwindcss`, added as a dev dependency. The axe scan failed on the existing sign-in page (`label-content-name-mismatch` on the brand link), so `components/flowdesk/brand-lockup.tsx` drops its `aria-label` and the logo gets `alt="Uniflex Labs"`. `tsconfig.json` excludes `tests/lint/fixtures`. `/styleguide` sits behind sign-in, because `lib/middleware.ts` treats it as an app page (U02 decides).
