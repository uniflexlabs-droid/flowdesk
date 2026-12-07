# U09a: App shell, navigation config, switcher, 404 and error pages

**Goal:** every studio page sits in one frame: a sidebar built from one navigation config that shows only what the person's role (and later plan) allows, a top bar with breadcrumbs, an account menu with the workspace switcher and Log out, and a sheet for mobile. Unknown handles, workspaces you aren't in and hidden records all show one designed 404. Unexpected errors show an error page with the request ID. This is the first of two prompts; U09b builds the first-run dashboard and the setup checklist registry.

**Read first:** mvp-plan unit U09, §3.5 (role matrix), §4.3 (not found, error), §4.4 (navigation), §4.5 (URL map), §2.6 (guards). PG-02 §4 (landing), §6 (switcher), §7 (SI-BR-09, SI-BR-10). pricing §4 (feature keys `leads`, `calendar` …). DESIGN.md §2 Foundations, §3 App shell, §6. Prototype CSS: `.side`, `.nav`, `.nav-lbl`, nav item, top bar, account menu, `.navopen` drawer and scrim (values only). Next docs in `node_modules/next/dist/docs/` for layouts with `cacheComponents`, `not-found`, `error`, `LayoutProps`. Code: `lib/auth/guards.ts`, `modules/identity/{index,server}.ts`, `modules/identity/data/landing.ts`, `app/w/[handle]/**`, `app/auth/actions.ts` (`signOut`), `components/ui/{sheet,dropdown-menu,avatar}.tsx`, `components/flowdesk/{brand-lockup,page-header}.tsx`, `tests/e2e/helpers/*`, `tests/fixtures/factories.ts`.

**Starting point:** U08b left a guarded placeholder at `app/w/[handle]/(studio)/dashboard/page.tsx` (workspace card + Sign out, calls `setLastWorkspace`), the `/w/[handle]` role redirect, a portal placeholder, and Next's default 404. There is no layout, sidebar, switcher or error boundary.

**Build:**
- **Navigation config** (`modules/identity/domain/navigation.ts`, exported from `index.ts`): one list of items, each with `id`, `label`, `href` (relative to `/w/<handle>`), Lucide icon name, `group` (§4.4: none, CRM, Sales, Work, Money, footer), `roles` (from §3.5 and §4.4's Member line) and optional `feature` key (pricing §4, e.g. Leads → `leads`). Every §4.4 item is listed now, with the unit that builds its page; **an item is shown only once its page exists** (see decision 1). Pure `visibleNavigation({ role, isAvailable, can })` returns the groups to render; `can(feature)` is passed in and is "allow" until U10 wires entitlements.
- **Studio layout** `app/w/[handle]/(studio)/layout.tsx`: `requireMember(handle)` and `setLastWorkspace` move here from the dashboard page (so every studio page checks membership on every request, SI-BR-10). Session-dependent parts stream behind `<Suspense>` with a skeleton of the sidebar and top bar (cacheComponents).
- **Sidebar** (`modules/identity/components/` or `components/flowdesk/app-sidebar.tsx`): 248 px, `surface-2`, brand lockup, groups with section labels, nav items 40 px `rounded-full`, icons 18 px `strokeWidth={1.8}`, active item lilac (from the current path), `aria-current="page"`. Footer: the account menu trigger (workspace name, role).
- **Account menu and workspace switcher** (dropdown on the existing `dropdown-menu`): signed-in name and email; every membership in a workspace that isn't deleted, with its name and role in human words, client memberships marked "Client portal", the current one ticked; **Log out** (existing `signOut`, local scope). Hidden for the MVP: New workspace, Add account (PG-02 §6). Settings and Invite members appear when U12 and U11 build them (same "page exists" rule).
- **Switching** (`switchWorkspace` server action in `app/w/[handle]/actions.ts` → use case `switchWorkspace` in `modules/identity`): Zod-parse the handle, `requireAccess` on the target, `set_last_workspace`, `track("workspace_switched", { workspace_id, role })`, redirect to `workspaceLandingPath` for that role. The membership list comes from a new use case `listMyWorkspaces` (extends `listLandingMemberships` with the workspace name).
- **Top bar**: sticky, white 86% with blur, bottom `line` border. Breadcrumb `Workspace name / Page` (page label from the nav config by path; current page bold ink). Under 980 px a menu button opens the sidebar in a left `Sheet` (86% wide, max 300 px, rounded right corners). Search, notifications and help wait for U38, U37 and later.
- **Dashboard page** stays the placeholder's route, now only the page header ("Dashboard") and `AuthNotice` inside the shell; the placeholder card and its Sign out leave the studio page (the portal placeholder keeps them). U09b fills it.
- **One 404 page** `app/not-found.tsx`: "Page not found", one line, a button back to the landing (`/dashboard`). Used for unknown paths, unknown handles, workspaces you aren't in, and (later) hidden records, so all look the same (U09-AC-03). Standalone, outside the shell, so it can't reveal that a workspace exists.
- **Error boundary** `app/w/[handle]/(studio)/error.tsx` (client): "Something went wrong", Try again (`reset`), and the request ID, passed from the layout through a small client context (falls back to `error.digest`). `app/global-error.tsx` only if Next's docs require it for the root.

**Rules to enforce:** SH-01 (nav by role and feature; the server still checks every request via the layout guard), SH-02 (Members land on the dashboard until U18), PG-02 §6, SI-BR-09, SI-BR-10, §4.3 "not found or no access".

**Hard constraints:** CLAUDE.md rules 2, 5, 7, 8, 9 (feature keys, never plan names), 11, 12. DESIGN.md: tokens only, no hex, no pixel radii, no shadows except popovers, no `dark:`, Lucide 1.8. No migration. No new dependency.

**Decisions to approve:**
1. **Sidebar items for pages that don't exist yet are hidden.** The config holds all of §4.4 with roles and feature keys now (so the role matrix is written and tested once), but each item carries the unit that builds it and stays hidden until then. Today every role sees only Dashboard; U11, U12, U13 … turn their items on. The alternative, showing all items with 404s or "Coming soon", breaks "build only what the plan lists".
2. **Switching is a server action, not a plain link**, so `workspace_switched` is sent and the last workspace is set before the redirect.
3. **One 404 at the app root** rather than one per segment, so every "not found or no access" case is identical.

**Not in this prompt:** first-run dashboard, greeting and checklist registry (U09b). My work (U18). Settings, Upgrade plan and the plan card in the sidebar (U10, U12). Invite members (U11). Search (U38), notifications (U37), help. Portal layout (U14). The "Clients and projects" sidebar group (DESIGN.md §3 item 3; not in §4.4).

**Acceptance:** U09-AC-01 (with today's pages: Owner, Admin and Member see what the config allows; unit tests cover the full matrix), U09-AC-02, U09-AC-03. U09-AC-04 is U09b.

**Tests to write and run:**
- Unit `modules/identity/domain/navigation.test.ts`: the full §4.4 / §3.5 matrix per role with every item available (Owner and Admin all items; Member exactly My work, Projects, Tasks, Clients, Docs; Client nothing); unavailable items hidden; a feature the plan lacks hides its item; groups with no visible item are dropped; every `href` is unique.
- Unit (component): account menu lists memberships with the client mark and current tick; breadcrumb label from the path.
- Integration `modules/identity/application/switch-workspace.int.test.ts` (DEV): switching to a workspace you belong to sets `last_workspace_id`; to one you don't is refused and sets nothing.
- End-to-end `tests/e2e/shell/shell.spec.ts`: Owner, Admin and Member each see their sidebar (U09-AC-01); a user in two workspaces switches from the account menu, lands on the other one, and a fresh sign-in lands there again (U09-AC-02); `/w/<someone-else's-handle>/dashboard` and `/w/no-such-handle/dashboard` show the same 404 (U09-AC-03); mobile navigation at 360 px opens and closes the sheet; Log out from the menu; axe on the dashboard and the 404.
- Existing e2e (`auth/landing.spec.ts`) updated where it clicked the placeholder's Sign out.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e
plus a runtime look at the shell at desktop and 360 px with `pnpm dev`.

**Report back:** files changed · migrations (none) · test results (passed / failed / not run) · deviations from the plan · follow-ups.

## As built

Approved as written (founder, 2026-12-06), including decisions 1–3.

**Deviations:**
1. **Dashboard is in the Member's sidebar until U18.** §4.4 gives Members no Dashboard, but SH-02 lands them there until My work exists; U18 takes `member` off the item.
2. **The error page's reference is the server error's digest** (which the server log and Sentry carry), and the page load's request ID only when there is no digest (client-side errors). A request ID from the first load would name the wrong request after client-side navigation.
3. **A 404 found after the page starts streaming keeps HTTP status 200 and the page's own title** (e.g. "Dashboard"). The guards run behind `<Suspense>` (cacheComponents), so Next has already sent the head. The body is the same 404 in every case (U09-AC-03); the test checks the body, not the title. Follow-up below.
4. **Pages keep their own `requireMember`.** The layout checks too, but layouts don't re-render on client-side navigation, so the page check is what makes SI-BR-10 hold on every request.
5. **Account menu without Settings and Invite members.** They appear when U12 and U11 build them (decision 1). The menu has the person's name and email, the workspaces, and Log out.

**Files:** `modules/identity/domain/navigation.ts` (+ test), `modules/identity/application/{switch-workspace,load-account-menu}.ts`, `switch-workspace.int.test.ts`, `modules/identity/data/landing.ts` (`listMyWorkspaceRows`, `findFullName`), `modules/identity/{index,server,schemas}.ts`, `modules/identity/components/{shell-context,nav-icons,account-menu,studio-sidebar,studio-top-bar}.tsx` (+ tests for the menu and top bar), `app/w/[handle]/(studio)/{layout,error}.tsx`, `_shell/load-shell.ts`, `dashboard/page.tsx`, `app/w/[handle]/actions.ts`, `app/not-found.tsx`, `tests/e2e/shell/shell.spec.ts`, `tests/e2e/helpers/shell.ts`, `tests/e2e/auth/landing.spec.ts`.

**Follow-ups:**
- A streamed 404 returns 200 with the page's title. Moving the membership check ahead of streaming (e.g. in Proxy, or a blocking layout once Next allows it with cacheComponents) would give a real 404 status. Decide with U13's record pages.
- `tests/e2e/auth/onboarding.spec.ts` is flaky (fails on the base commit too): right after the confirm link, the setup form is briefly rendered twice and `getByLabel("Your name")` matches two inputs, or a typed value is lost. Wait for the page to settle before filling.
