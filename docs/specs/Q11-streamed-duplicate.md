# Q11 — A streamed section shows twice after a full page load

**Goal:** find what makes React render a streamed section on the client while the server's copy of it is still waiting to be revealed, fix that cause, and close Q-11. This unblocks PR #30 (U12e), whose CI failed twice on it (run 52114471905).

**Base:** stacked on `u12e-account` (branch `q11-streamed-duplicate`, PR into `u12e-account`). A branch from `main` would fail CI before any test runs: DEV already has U12e's migration `u12_account`, and CI fails when DEV has a migration the branch lacks (STATE, 2026-12-21). No migration here.

**Read first:**
- `docs/STATE.md` Q-11; mvp-plan §5.5 (e2e); `playwright.config.ts`.
- `app/w/[handle]/(studio)/layout.tsx`, `modules/identity/components/shell-context.tsx`, `app/w/[handle]/(studio)/error.tsx`, `app/onboarding/page.tsx`.
- React's streaming runtime in any streamed page (`$RC`, `$RV`, `$RT`), and `node_modules/next/dist/compiled/react-dom/cjs/react-dom-client.production.js`: `registerSuspenseInstanceRetry`, `isSuspenseInstancePending`, and the dehydrated Suspense update path that calls `retrySuspenseComponentWithoutHydrating`.

**What the failing run already shows** (trace, network and DOM snapshots from run 52114471905, attempt 2; no new run needed):
1. The server's HTML is well-formed. Every `<div hidden id="S:n">` is followed by its `$RC("B:n","S:n")`. Pages are partial prerenders (`x-nextjs-postponed: 1`).
2. React 19.3 doesn't reveal a streamed section at once. `$RC` marks the boundary `$~` and queues it. `$RV` reveals the queue on the next frame, or after a throttle: up to `$RT`+300 ms, where the shell sets `$RT` on its first frame, or until 2300 ms after navigation starts. **`$RV` is also what removes the hidden `S:n` div.**
3. In the failing test, `S:3` and `S:0` were still in `<body>` when `reload` resolved on `load`, and gone 11 ms later. On `/dashboard`, `S:3` was there at `load` and the strict-mode check failed 44 ms after. So the hidden copy is short-lived, and Playwright asserts inside that window.
4. A hidden copy alone would give one match, not two. The visible second copy means React's client had already rendered the section itself. React does this when a boundary that is still dehydrated and pending (`$?` or `$~`) receives an update, for example from a context change above it: it can't hydrate pending content, so it renders it fresh from the RSC payload and deletes the placeholder. That path logs nothing in production, so the browser console alone may stay silent.
5. **A trigger in the studio:** `ShellRequestId` sits inside the sidebar's boundary and calls `setRequestId` on `ShellProvider` in an effect. That provider wraps every studio boundary. When the sidebar hydrates while the page's or top bar's reveal is still queued, the context change makes React render that boundary on the client. The note "ruled out" in Q-11 has no recorded test behind it. Local attempts used equal server delays, which put every boundary in one reveal batch, so nothing was pending when the effect ran.
6. **Not explained by 5:** `/onboarding` (no studio shell, one boundary) showed the same thing at 360px. Some other update there, likely Next's own router state during hydration, does the same. Step 1 finds it.

**Build:**
1. **Prove it on CI before fixing** (diagnostic commit, one CI run):
   - `tests/e2e/helpers/streaming.ts`: an init script (`page.addInitScript`) that watches `<body>` and records, for each `S:n`, how it went. "Revealed" means the server's script slotted it in while `B:n` was still in the document. "Client-rendered" means `B:n` was gone before `S:n` was removed, or `$RC` found no `B:n`. It also records the time, and each browser console message and page error. A `test` built with `test.extend` attaches that record to every test and fails it on any client-rendered boundary.
   - Use it in `tests/e2e/settings/settings.spec.ts`, `settings/payments-documents.spec.ts`, `tests/e2e/team/*`, `tests/e2e/shell/*` and `tests/e2e/auth/onboarding.spec.ts`. Push, read the attachments, and record which pages and boundaries are hit and the console output.
   - Locally, try to reproduce with CDP network throttling (latency and throughput, so the HTML chunks arrive spread out) as well as CPU throttling.
2. **Fix the studio trigger:** the request ID stops being React state in `ShellProvider`. `ShellRequestId` writes it to a small store outside React state (a ref in the provider, read through `useSyncExternalStore` by `useShellRequestId`). The context value then changes only when someone opens or closes the mobile navigation. The error page still shows the page load's request ID.
3. **Other triggers step 1 finds** (onboarding, or anything else): fix them in our code the same way, so nothing above a streamed boundary updates during hydration. If the trigger is inside Next or React, **stop and ask** with what was found. No workaround that only hides the duplicate.
4. **Regression spec** `tests/e2e/shell/streaming.spec.ts`: with network and CPU throttling, load and reload `/dashboard`, `/settings/business`, `/settings/portal` (upgrade prompt) and `/settings/team` several times each as an Owner, and on a phone viewport `/onboarding` for a new account. Each load must have no client-rendered boundary and exactly one `Legal name`, `upgrade-prompt` and setup item. It must fail before step 2's fix (shown in the report) and pass after.
5. Keep the probe fixture in the specs above. It's cheap, and the next time this happens it names the boundary.

**Rules to enforce:** none from the plan's rule IDs. Q-11's own condition: no locator change that skips hidden elements, and no waits added to existing tests to step around the window.

**Hard constraints:** CLAUDE.md hard rules 7 (report only tests that ran), 8 (no `.env` reads, no secrets: traces carry test-account cookies, so leave them out of reports), 11 (no new dependency: the probe is plain DOM code). DESIGN.md is untouched: no visible change.

**Not in this prompt:** upgrading Next or React; changing `cacheComponents`/`partialPrefetching`; restructuring pages or their Suspense boundaries; the unrelated `/auth/login` prerender errors in the CI log (`rate_limit_hit failed for "invite_peek"` during prerender) and the `Template test could not render` ZodError, both logged as follow-ups.

**Acceptance:**
- The cause is named with evidence from a CI run (step 1), not assumed.
- After the fix, the regression spec and the probe report no client-rendered boundary on CI.
- `pnpm test:e2e` on a fresh CI run of this branch: no failures, and none of the failed or flaky tests from run 52114471905 (settings logo, business details, and the attempt-1 flakes) fail or need a retry.
- PR #30's CI goes green once this merges into `u12e-account`.

**Tests to write and run:**
- New: `tests/e2e/shell/streaming.spec.ts`; the probe fixture in the specs from step 1.
- Unit: `useShellRequestId` returns the ID `ShellRequestId` set, and setting it doesn't re-render a sibling that only reads `useShell()`.
- Run: `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test`, `pnpm test:e2e` locally (whole suite) and on CI (two fresh runs).

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e
and CI's `ci` check is green on this branch's PR, then on PR #30.

**Report back:** the cause, with the CI evidence · files changed · test results (passed / failed / not run) · CI run IDs · deviations · follow-ups. Update STATE.md: close Q-11 with its cause, the last verified state, and a decision row if the probe stays in the specs.

## As built

- **Cause confirmed** by the probe on CI (run 53166893987, cancelled at the 30-minute job limit after the probe's failures and retries) and locally. Three triggers, not one:
  1. `ShellRequestId` → `ShellProvider` state: studio pages' own sections (`B:3`). Fixed: the request ID lives in a store outside React state (`useSyncExternalStore`), created per provider, so per request on the server and per tab in the browser.
  2. `AuthNotice`'s `router.replace` removing `?notice=`: every onboarding test (`B:1`, the form), and any page reached with a notice. Fixed: the toast shows at once; the URL waits until the HTML is in and no streamed section is waiting (capped at 5 s).
  3. A studio page answering with the 404 after the sidebar began streaming: Next drops the pending sidebar on the client. Inside Next, so not fixed here (founder): the probe excuses it only in the two named 404 tests (`NOT_FOUND_AFTER_STREAMING`), and only on pages that end on the 404 heading. Follow-up F-03 in STATE.
- **Added at the founder's request:** `tests/e2e/shell/not-found-leak.spec.ts` checks that the raw HTML, RSC and prefetch responses, and every response the browser gets, carry none of the refused workspace's or page's data.
- **Regression spec:** throttling reproduces trigger 1; trigger 2 reproduces only unthrottled, so the onboarding case loads `/onboarding?notice=email-confirmed` first without throttling.
- **Deviation:** the probe stays in the specs from step 1 and fails on any client-rendered boundary; `tests/e2e/shell/streaming.spec.ts` uses it too.
