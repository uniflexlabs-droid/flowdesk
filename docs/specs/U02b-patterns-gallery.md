# U02b — Design system: patterns and gallery

**Goal:** the four U02 patterns exist in `components/flowdesk/` and appear in `/styleguide` with all their states. The gallery is covered by automated axe and keyboard tests and is hidden in production. Finishes U02.

**Read first:** mvp-plan unit U02, §4.2 (U02 rows), §4.3, §2.18. DESIGN.md §1.5, §1.6, §1.7, §2 (eyebrow, typography), §4 ("Page header", "Empty state"). The U02a work order ("Found while building"). Base UI `alert-dialog` docs (`node_modules/@base-ui/react/alert-dialog`).

**Starting point:** U02a primitives are done and in `/styleguide`. The gallery is behind sign-in (`lib/middleware.ts` treats it as an app page) and has no production guard.

**Build:**
- **`components/flowdesk/page-header.tsx`:** eyebrow (12px uppercase, 10px colour square before it, tone prop from the palette), `h1` 40/44 bold with tight tracking, optional sub line (16/24, muted, max 62ch), actions slot aligned right that wraps under the title on small screens.
- **`components/flowdesk/empty-state.tsx`:** dashed 1.5px `line-strong` border, `rounded-row`, centred muted text. Two variants (§4.3): `first-run` (one sentence on what will appear, one primary action) and `filtered` ("Nothing matches these filters" and a Clear filters button calling `onClear`).
- **`components/flowdesk/status-pill.tsx`:** `StatusPill` renders a Badge from a state and a map `{ [state]: { tone, label } }`, plus `defineStatusMap()` so each module declares its one table with type checking (DS-02: always a text label; unknown state throws in development, never renders a bare colour). No module maps yet; the gallery uses a sample invoice map clearly marked as a sample, and real maps come with their modules.
- **`components/flowdesk/confirm-dialog.tsx`:** built on Base UI `AlertDialog` (role `alertdialog`), styled like Dialog. Props: trigger, title, description, confirm label, `destructive`, `onConfirm` (may be async: the confirm button shows `loading` and the dialog stays open until it resolves; on error it stays open), and optional `confirmText`: type-to-confirm, where the confirm button stays disabled until the typed text matches exactly.
- **Gallery:** sections for the four patterns in every state (page header with and without sub line and actions; empty state, both variants; every tone through StatusPill; confirm dialog plain, destructive, type-to-confirm, async).
- **Production guard (§1.6):** `/styleguide` calls `notFound()` in production unless `STYLEGUIDE_ENABLED=true` (new optional server variable in `lib/env.ts` and `.env.example`). The rule is a pure function in `lib/styleguide.ts`. Playwright's web server sets the flag, so end-to-end tests can reach the gallery from a production build; Vercel never sets it.
- **Public route:** `lib/middleware.ts` lets `/styleguide` through without sign-in. It shows no data, and production serves a 404.
- **DESIGN.md:** run the §1.7 checks and tick §1.5, §1.6 and §1.7.

**Rules to enforce:** DS-02 (status pills carry text), DS-03 (motion off under reduced motion, as in U02a), §2.18 (dialogs trap focus and return it on close; axe clean).

**Hard constraints:** CLAUDE.md UI rules (tokens only, no `dark:`, lucide at 1.8, sentence-case copy). Rule 11: `alert-dialog` comes from `@base-ui/react`, which is already installed. `lib/middleware.ts`: no code between `createServerClient` and `getClaims()`; only the public-path list changes. Rule 8: the new variable is named in `lib/env.ts` errors, never printed.

**Not in this prompt:** module status maps (each module, e.g. invoices U27), `LimitBanner` and `ReadOnlyBanner` (U10), `MoneyDisplay` and `DateDisplay` (U03), the app shell and navigation pill (U09).

**Acceptance:** U02-AC-01 (patterns), U02-AC-02 (gallery axe clean), U02-AC-03 (Dialog, Sheet and DropdownMenu work by keyboard alone and return focus).

**Tests to write and run:**
- Component: `confirm-dialog.test.tsx` (type-to-confirm keeps the button disabled until the text matches exactly; async confirm shows busy, then closes; a failed confirm stays open), `status-pill.test.tsx` (the mapping table gives tone and label; unknown state throws), `empty-state.test.tsx` (each variant's copy and action; Clear filters calls `onClear`), `page-header.test.tsx` (one `h1`; actions render).
- Unit: `lib/styleguide.test.ts` (development on; production off; production with the flag on).
- End-to-end: `tests/e2e/ui/styleguide.spec.ts`: whole-page axe scan at both viewports, and keyboard paths. Dialog: Enter opens, Tab stays inside, Escape closes, focus returns to the trigger. Sheet: the same. DropdownMenu: Enter opens, ArrowDown moves, Escape closes, focus returns. ConfirmDialog: type-to-confirm by keyboard.
- Manual: `pnpm build && pnpm start` without the flag: `/styleguide` is a 404.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e

**Report back:** files changed · test results (passed / failed / not run) · deviations from the plan · follow-ups.

**Deviations from the plan, named:**
- DESIGN.md §1.6 says `notFound()` whenever `NODE_ENV` is production. End-to-end tests run a production build (U01a), so the gallery's axe and keyboard tests (U02-AC-02, AC-03) could never reach it. The `STYLEGUIDE_ENABLED` flag keeps production closed by default and lets the test server open it.
- `/styleguide` becomes public (U01a left this to U02).

**Found while building:**
- `PageHeader`'s title is 32/40 under 640px and 40/44 above it, so long titles don't wrap three times on a phone (derived; DESIGN.md gives only the desktop size).
- Opening a DropdownMenu by keyboard highlights its first item (Base UI); the keyboard test checks that, then ArrowDown.
- The flag is read when the page renders, which with `cacheComponents` can be at build time; it has to be set for `pnpm build` as well as `pnpm start`. Playwright's `webServer.env` covers both.
- DESIGN.md §1.7 greps: no hex colours, no stock greys, no `dark:`; the remaining `rounded-lg` and `rounded-md` are the deliberate ones in the §1.4 table (popup items, tooltip, the shortcut key hint).
- First CI run (PR #4): the axe scan and the Dialog focus-trap check could each run a moment too early. Base UI gives a Checkbox, Radio or Switch wrapped in a `<label>` its name only after hydration (a layout effect sets `aria-labelledby`), and its focus trap passes focus through guard elements while wrapping. The gallery spec now waits for a named switch before it starts and polls focus after each Tab. Follow-up for feature forms: name these controls in a way the server HTML carries (an explicit `aria-labelledby`, or Base UI `Field.Label`), not only by wrapping them.

**Manual checks, 2026-11-29:** `pnpm build && pnpm start` without the flag: `/styleguide` 404, `/auth/login` 200.
