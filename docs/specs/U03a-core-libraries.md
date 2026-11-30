# U03a — Core libraries

**Goal:** the shared building blocks for errors, logging, money, dates, Indian-format validation and analytics, fully tested before any module depends on them. First of two prompts; U03b adds the money and date components.

**Read first:** mvp-plan unit U03, §2.6, §2.8, §2.9, §2.10, §2.15. `node_modules/next/dist/docs/` on Proxy and forwarding request headers. Existing `lib/observability/{scrub,sentry}.ts`, `lib/auth/{action-result,log}.ts`, `lib/env.ts`, `lib/middleware.ts`, `proxy.ts`.

**Starting point:** `lib/client.ts`, `lib/server.ts`, `lib/middleware.ts` and `proxy.ts` exist (§0.6). Auth actions use their own `ActionResult` in `lib/auth/action-result.ts`. Sentry is wired up and stays off without a DSN. No request IDs, no `Result`, no money, date or validator helpers yet.

**Build:**
- **`lib/errors.ts`:** `AppError` with the nine codes from §2.9, `appError(code, message, opts)`, and default user-facing copy for each code (the §2.9 UI column).
- **`lib/result.ts`:** `Result<T>`, `ok(data)`, `err(error)`, and `toInternal(e, requestId)`, which logs an unexpected error and returns `INTERNAL` with the request ID. Errors are never swallowed.
- **`lib/request-id.ts`:** `REQUEST_ID_HEADER = "x-request-id"`, `newRequestId()` (`crypto.randomUUID()`), and `getRequestId()` (server-only, reads `headers()`, falls back to a fresh ID).
- **`proxy.ts` / `lib/middleware.ts`:** `proxy.ts` creates the ID (or keeps a valid incoming one) and passes it to `updateSession`. There it's set on the forwarded request headers and the response header. The `createServerClient`→`getClaims()` block is not touched, and `supabaseResponse` is still returned as is.
- **`lib/logger.ts`:** `logger.{debug,info,warn,error}(event, fields)` writes one JSON line with `ts`, `level`, `event`, `requestId` and fields. Values pass through `lib/observability/scrub.ts`, so emails, phone numbers and GSTINs never reach a log. `lib/auth/log.ts` switches to it.
- **`lib/money.ts`:** `type Paise = bigint`. `roundDiv(numerator, denominator)` (BigInt, rounding rule below), `mulRate(quantityMilli, ratePaise)` (= round(q × r / 1000)), `percentOf(paise, bp)`, `formatINR(paise)` → `₹1,23,456.50` via `Intl.NumberFormat("en-IN")`, and `parseINR(text)` → paise or a typed error. `parseINR` accepts `₹`, commas, spaces and up to 2 decimals; it rejects more decimals, letters, and amounts over the §2.15 limits. `MAX_LINE_PAISE` and `MAX_DOCUMENT_PAISE` constants.
- **`lib/dates.ts`** (on `@date-fns/tz`): `todayIn(tz, now)` → `YYYY-MM-DD`, `isOverdue(dueDate, tz, now)` (LB-02), `financialYearOf(date)` → `{ start, end, label: "2026-27", short: "26-27" }`, `formatDate(date)` → `09 Nov 2026`, `formatDateTime(instant, tz)`. `DEFAULT_TZ = "Asia/Kolkata"`.
- **`lib/validators.ts`:** pure checks plus a Zod schema for each. GSTIN: 15-character format, state code 01–38 or 97, embedded PAN, and the mod-36 check character. PAN, IFSC (`AAAA0XXXXXX`), UPI ID (`name@handle`), PIN code (6 digits, not starting with 0), Indian mobile (`+91` optional, 10 digits starting 6–9, normalised to `+91XXXXXXXXXX`).
- **`lib/analytics.ts`** (server-only, on `posthog-node`): `track(event, { workspaceId, userId, ...props })`. The event name must be `object_action` snake_case. Without `POSTHOG_KEY` it's a no-op, as Sentry is without a DSN. In development and tests it throws if a property name or value looks like an email or phone number. `flush()` for jobs.
- **`lib/admin.ts`:** `import "server-only"`; `createAdminClient()` with the secret key from `lib/env.ts`, no session persistence, a new client per call. Usage is limited to §2.6, enforced by the boundary lint if a rule fits, otherwise documented in the file.
- **`lib/env.ts` and `.env.example`:** optional `POSTHOG_KEY` and `POSTHOG_HOST` (default the EU or US host as configured), plus `SUPABASE_SECRET_KEY` if it isn't there already. Names only, never values.
- **Dependencies (§2.1 stack, arriving in their unit):** `@date-fns/tz`, `posthog-node`.

**Rules to enforce:** LB-01 (no module formats money or dates itself), LB-02 (`isOverdue` false on the due date, true from the next day, in the workspace time zone). §2.9 (expected failures returned, unexpected thrown and mapped to `INTERNAL` with the request ID). §2.10 (IDs only in logs and analytics).

**Hard constraints:** rule 3 (paise in `bigint`, no floats anywhere in `money.ts`, not even inside `parseINR`: parse the string digits). Rule 2 (admin client `server-only`). Rule 8 (no secrets printed). Rule 11 (only the two §2.1 packages above). `lib/middleware.ts`: nothing between `createServerClient` and `getClaims()`.

**Decision needed before build: rounding of negative amounts.** "Half-up" in §2.15 doesn't say what happens to −0.5 paise. Recommendation: **round half away from zero**, so a credit note is exactly the negative of the invoice it reverses (−12.5 → −13). The alternative, half towards +∞ (−12.5 → −12), makes a credit note differ from its invoice by a paisa. To be recorded in STATE.md and covered by A-13 (CA review).

**Not in this prompt:** `MoneyDisplay`, `MoneyInput`, `DateDisplay`, `DatePicker` and the Calendar restyle (U03b). `requireMember` and the guards (U06). Moving the auth actions from `ActionResult` to `Result` (U07/U08 bring them into line; recorded as a follow-up). GST maths (`modules/documents/domain/gst.ts`, U22+). Client-side PostHog page views (the unit that adds the app shell).

**Acceptance:** U03-AC-01 (money), U03-AC-02 (dates), U03-AC-03 (validators). U03-AC-04 is in U03b; `parseINR("₹1,23,456.5") === 12345650n` is tested here as its basis.

**Tests to write and run (unit):**
- `lib/money.test.ts`: table-driven rounding (±0.5, ±1.5, ±2.5, half away from zero), `mulRate` at the §2.15 limits without loss, negatives, `formatINR` grouping (`₹0.00`, `₹1,00,000.00`, `₹10,00,00,000.00`, negatives), `parseINR` accepting and rejecting inputs, and a round trip.
- `lib/dates.test.ts`, run with `TZ=UTC`: due 12 Nov is not overdue at 23:59 IST on 12 Nov and is overdue at 00:00 IST on 13 Nov (U03-AC-02). `todayIn` across the UTC/IST midnight. Financial year on 31 Mar and 1 Apr. `formatDate` gives `09 Nov 2026`.
- `lib/validators.test.ts`: real-format valid examples for each; a GSTIN with a wrong check character, state code 00, 39 or 99, or a mismatched PAN rejected; phone normalisation.
- `lib/result.test.ts`, `lib/errors.test.ts`: helpers; `toInternal` logs and returns `INTERNAL` with the ID.
- `lib/logger.test.ts`: one JSON line; request ID present; an email in the fields is scrubbed.
- `lib/analytics.test.ts`: no-op without a key; throws on an email or phone property and on a bad event name; sends IDs (client mocked).
- `lib/request-id.test.ts` and an extended `lib/middleware` test if one exists: incoming valid ID kept, invalid replaced, header on the response.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test
(no screens, so no e2e changes. `pnpm test:e2e` runs as a regression check for the proxy change)

**Report back:** files changed · dependencies added · test results (passed / failed / not run) · deviations from the plan · follow-ups.

## Found while building

- **Rounding decided:** half away from zero (founder, 2026-11-30). Recorded in STATE.md, mvp-plan §2.15 and ADR-0004.
- **`lib/middleware.ts` unchanged.** `proxy.ts` sets the request ID on the request before `updateSession`, and the existing `NextResponse.next({ request })` forwards it. This is simpler than the planned change and leaves the Supabase block untouched.
- **`getRequestId()` lives in `lib/request-id.server.ts`** (server-only, reads `headers()`), so the pure helpers in `lib/request-id.ts` stay importable by the proxy and tests.
- **`tsconfig.json` target ES2017 → ES2020** for BigInt literals. Type-checking only, since Next compiles with SWC.
- **Logger bug caught by tests:** a field named `event` overwrote the line's event. The logger's own keys (`ts`, `level`, `event`) can't be overwritten now.
- **Admin-client lint:** `no-restricted-imports` blocks `@/lib/admin` in `**/components/**` and in route `page.tsx`/`layout.tsx` files. Proved by fixtures in `tests/lint/`. Server actions and use cases aren't blocked, because trusted flows named by units need it there; review catches misuse.
- **Follow-ups:** `logAuthIssue` now writes through the logger but has no request ID yet (its callers are sync), and auth actions still use `ActionResult`. Both are brought into line in U07/U08. PostHog region (Q-04).
