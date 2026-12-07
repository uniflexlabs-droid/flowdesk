# U09b: First-run dashboard and setup checklist registry

**Goal:** a new workspace opens on a dashboard that greets the person and shows a setup checklist. The checklist comes from one registry; each later unit adds its own item, and an item is done when its data exists (nothing stored as "checked"). Second of two U09 prompts; U09a built the shell.

**Read first:** mvp-plan unit U09 (scope, SH-02, U09-AC-04), U39 ("Setup checklist until complete"), U11, U12, U13, U21 and U23 (the items they register), §4.3 (first-run empty, loading), §3.5 (who may do each setup step). PG-01 §5 (what setup defers to the checklist). DESIGN.md §2 Foundations, §4 (cards, empty state), §6 copy. Prototype: `.vh` header and `hello()` (greeting and date line), card CSS (values only). Code: `docs/specs/U09a-app-shell.md`, `modules/identity/domain/navigation.ts` (same "available" pattern), `app/w/[handle]/(studio)/{_shell/load-shell.ts,dashboard/page.tsx}`, `modules/identity/data/landing.ts` (`findFullName`), `lib/dates.ts`, `components/flowdesk/{page-header,empty-state}.tsx`, `lib/auth/guards.ts`.

**Starting point:** the dashboard is the U09a shell page with a "Dashboard" header and `AuthNotice`. No greeting, no checklist.

**Build:**
- **Registry** `modules/identity/domain/setup-checklist.ts` (pure, exported from `index.ts`): `SETUP_ITEMS`, each with `id`, `label`, one-line `description`, `href` (under `/w/<handle>`), `roles` (Owner and Admin; §3.5, ST-01), optional `kinds` (Invite your team: Business only, U11), `unit`, and `available` (false until the unit ships the page and the done check, as in `NAV_ITEMS`). Items, in this order: Add business details (U12), Add payment details (U12), Add your first client (U13), Add your first service (U21), Send your first quotation (U23), Invite your team (U11, Business). Pure `setupChecklist({ role, kind, isAvailable, done })` returns the visible items with `done` set, `doneCount`, `total`, and `complete`.
- **Done checks** `modules/identity/application/load-setup-checklist.ts` (`server.ts`): a map from item ID to an async check `(ctx) => Promise<boolean>`. It's empty today; each unit adds its own check (through the owning module's `server.ts`) when it flips `available`. The use case runs checks only for visible items, in parallel, and returns a `Result`. An available item with no check is a programming error (unit test).
- **Greeting** (pure, `modules/identity/domain/greeting.ts`): "Good morning / afternoon / evening, <first name>" by the hour in the workspace's time zone (`DEFAULT_TZ` until U12 makes it editable, decision 2), plus the date line "Monday, 7 December". First name is the first word of `profiles.full_name`; when it's empty, just "Good morning".
- **Dashboard page** `app/w/[handle]/(studio)/dashboard/page.tsx`: the greeting replaces the "Dashboard" header (eyebrow stays "Overview"). Below it the checklist card while it isn't complete, otherwise the first-run empty state (one sentence: money, work and what needs you will show here as you add clients, projects and invoices; no action until a page exists to send people to). Streams behind `<Suspense>` with a skeleton in the card's shape. Members see the greeting and the empty state, never the checklist.
- **`SetupChecklist` component** `modules/identity/components/setup-checklist.tsx`: a card titled "Finish setting up" with "N of M done", and a row per item: a check circle (done) or empty circle, label, description, and a link "Start" for items not done. Done rows have no link. Tokens only; Lucide 1.8.

**Rules to enforce:** U09 scope ("done when its data exists; nothing is stored"), SH-02 (Members land on the dashboard), U39 (checklist shown until complete), §4.3 first-run and loading states, ST-01 (setup items for Owner and Admin only).

**Hard constraints:** CLAUDE.md rules 2, 4, 5, 7, 8, 11, 12. No migration. No new dependency. DESIGN.md: tokens, no hex, no pixel radii, no shadows, no `dark:`, sentence-case copy.

**Decision to approve:**
1. **No checklist item is shown yet.** Every item's page is built in U11–U23, so with the "link only to pages that exist" rule (U09-AC-04) the registry starts with all six items listed and hidden, as the sidebar did. Today a new workspace sees the greeting and the first-run empty state. U12 is the first unit that makes the checklist appear (business and payment details). The alternative, a filler item that's always done ("Create your workspace"), adds nothing the person can act on. **Recommended: as written.**
2. **The greeting uses `Asia/Kolkata`.** Workspaces have no time zone column yet (U07b decision); U12 adds it and the greeting reads it then.

**Not in this prompt:** the items' done checks and pages (U11, U12, U13, U21, U23). Metrics, Needs attention, charts (U39). My work (U18). Analytics (none listed for U09; `dashboard_viewed` is U39).

**Acceptance:** U09-AC-04 (a new workspace sees the checklist state; available items link only to pages that exist). U09-AC-01 to 03 were U09a.

**Tests to write and run:**
- Unit `modules/identity/domain/setup-checklist.test.ts`: order; Owner and Admin see items, Member and Client see none; Invite your team only on Business; unavailable items hidden; `done` counts and `complete`; complete when every visible item is done; no visible items → not shown; every **available** item's `href` starts with the `href` of an available nav item (U09-AC-04), checked against `NAV_ITEMS`; IDs and hrefs unique.
- Unit `modules/identity/domain/greeting.test.ts`: morning, afternoon and evening edges (11:59, 12:00, 16:59, 17:00) in Asia/Kolkata from a UTC instant; first name from a full name; empty name.
- Unit `modules/identity/application/load-setup-checklist.test.ts`: runs only the visible items' checks; every available item has a check; a failing check returns an error `Result`.
- Component `modules/identity/components/setup-checklist.test.tsx`: count, done rows without a link, "Start" links to `/w/<handle><href>`.
- End-to-end `tests/e2e/shell/dashboard.spec.ts`: a new Owner sees the greeting with their first name and the first-run state; every link in the checklist (none today) and on the page goes to a page that isn't the 404; a Member sees no checklist; 360 px; axe on the dashboard.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/shell
plus a look at the dashboard at desktop and 360 px with `pnpm dev`.

**Report back:** files changed · migrations (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

## As built

Approved as written (founder, 2026-12-07), including decisions 1 and 2.

**Deviations:**
1. **The checklist card is titled "Finish setting up"**, not "Set up your workspace": that is already the heading of `/onboarding`, and two pages with the same heading read as one.
2. **No integration test.** No check runs against the database yet (the map is empty), so the use case is unit-tested with stub checks; each unit that adds a check adds its integration test.
3. **The dashboard reads the membership, workspace and name through `loadShell`** (cached per request, and it calls `requireMember`), so the page adds no queries of its own today.

**Files:** `modules/identity/domain/{setup-checklist,greeting}.ts` (+ tests), `modules/identity/application/load-setup-checklist.ts` (+ unit test), `modules/identity/components/setup-checklist.tsx` (+ test), `modules/identity/{index,server}.ts`, `app/w/[handle]/(studio)/dashboard/page.tsx`, `tests/e2e/shell/dashboard.spec.ts`, `tests/e2e/auth/landing.spec.ts` (dashboard heading is now the greeting).

**For the units that add items (U11, U12, U13, U21, U23):** flip the item's `available`, add its check to `SETUP_CHECKS` through the owning module's `server.ts`, and add an integration test that the check is false for a new workspace and true once the data exists. The unit test fails if an available item has no check or links outside an available sidebar page.

**Follow-ups:**
- `tests/e2e/shell/shell.spec.ts` "switches from the account menu" fails on the phone project (3 of 3 with `--repeat-each=3`), on this branch and on `main` alike; it passed earlier the same day. After switching and pressing Escape, Log out clicks "Open navigation" and the sheet never opens (`helpers/shell.ts` `navigationPanel`). Pre-existing U09a test or sheet state after a server-action redirect; investigate before U11 adds more shell items.
- `tests/e2e/auth/onboarding.spec.ts` flake (U09a follow-up) still seen once.
