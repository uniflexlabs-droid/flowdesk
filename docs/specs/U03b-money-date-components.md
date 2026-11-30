# U03b — Money and date components

**Goal:** the four shared components every money and date screen uses: `MoneyDisplay`, `MoneyInput`, `DateDisplay` and `DatePicker`. They sit on `lib/money.ts` and `lib/dates.ts` (U03a), so no screen formats or parses money or dates itself (LB-01). Second of two prompts for U03; it closes the unit.

**Read first:** mvp-plan unit U03, §2.15. `DESIGN.md` §0 (checklist 1.4 and 1.7: Calendar is the remaining exception), type and numbers sections (`.num`, Geist Mono, `09 Nov 2026`). Prototype CSS for inputs, the `₹` prefix field (`.dinp`, `.rc-rate`) and the calendar grid (`/* calendar */`, around line 819) for values only. Existing `lib/money.ts`, `lib/dates.ts`, `components/ui/{calendar,popover,input,input-group,button}.tsx`, `app/(dev)/styleguide/_components/primitives.tsx`.

**Starting point:** `lib/money.ts` has `formatINR`, `parseINR` (typed errors, `allowNegative`, `max`) and the limits. `lib/dates.ts` has `DateString` (`YYYY-MM-DD`), `isDateString`, `todayIn`, `formatDate`, `formatDateTime`, `DEFAULT_TZ`. `components/ui/calendar.tsx` is the stock shadcn one on `react-day-picker` 10, not restyled. No money or date components exist.

**Build:**
- **`components/ui/calendar.tsx` restyled** to tokens: surface, ink text, mono day numbers, today as an ink disc, selected as violet, outside days dim, `rounded-input` cells, lucide chevrons at `strokeWidth={1.8}`, Monday as first day, weekday header in the uppercase muted style. No `dark:`, no hex, no pixel radii. Tick DESIGN.md §0 items 1.4/1.7 for Calendar.
- **`components/flowdesk/money-display.tsx`:** `<MoneyDisplay paise={bigint} />` renders `formatINR` in a `.num` span. Props: `tone` (`default`, `muted`, `bad` for overdue amounts), `signed` (shows `+`/`−` for ledger rows). Negative values use a true minus sign. No float conversion anywhere.
- **`components/flowdesk/money-input.tsx`** (client): controlled, `value: bigint | null`, `onChange(paise: bigint | null)`, works with react-hook-form's `Controller`. Built on `InputGroup` with a `₹` prefix, `inputMode="decimal"`, `.num`. The text is kept as typed; every change and paste goes through `parseINR` and reports paise, or `null` with the `ParseINRError` passed to `onError` and shown via `aria-invalid`. On blur a valid value is reformatted with Indian grouping (`1,23,456.50`). Props `allowNegative`, `max` (default `MAX_LINE_PAISE`), plus the usual `id`, `name`, `disabled`, `aria-*`. Error copy for each `ParseINRError` lives in the component (short, plain).
- **`components/flowdesk/date-display.tsx`:** `<DateDisplay date={DateString | Date} />` renders a `<time dateTime>` with `formatDate`; `withTime` and `tz` props use `formatDateTime`. `.num` when `mono` is set (table dates).
- **`components/flowdesk/date-picker.tsx`** (client): a button showing `formatDate(value)` or a placeholder, opening the restyled `Calendar` in a `Popover`. Controlled, `value: DateString | null`, `onChange(date: DateString | null)`; never hands a `Date` to the caller, so no time-zone shift. Props `min`/`max` (`DateString`), `clearable`, `disabled`, `id`, `aria-*`. Keyboard: the trigger opens with Enter/Space, arrow keys move days (react-day-picker), Escape closes and returns focus.
- **Styleguide:** a "Money and dates" section in `app/(dev)/styleguide/_components/primitives.tsx` showing each component and its states (empty, valid, error, disabled, negative).

**Rules to enforce:** LB-01 (components call `lib/money` and `lib/dates`, never `Intl` or `date-fns` formatting directly). Rule 3 (the value crossing the component boundary is `bigint` paise, never a number).

**Hard constraints:** CLAUDE.md UI rules (tokens only, light only, no shadows on cards, lucide at 1.8, mono for money and dates). Restyle Calendar in this task, don't re-run `shadcn add` on it. Rule 11: no new dependency (`react-day-picker`, `date-fns`, `@date-fns/tz` are already installed).

**Not in this prompt:** quantity and percentage inputs (`_milli`, `_bp`), arriving with the line-item editor (U22+). Date ranges and the Calendar page (later units). Moving existing screens onto these components (none show money or dates yet).

**Acceptance:** U03-AC-04 (`MoneyInput` never produces a float; pasting "₹1,23,456.5" gives 12345650 paise). Together with U03a, U03 is Done.

**Tests to write and run:**
- Component (`pnpm test`): `money-input.test.tsx`: typing "1234.5" → `1234_50n`; paste "₹1,23,456.5" → `12345650n` (U03-AC-04); every `onChange` value is `bigint` or `null` (`typeof` checked); "12.345" → `null` + `too_many_decimals` + `aria-invalid`; "-5" rejected unless `allowNegative`; over `max` → `too_large`; blur reformats to `1,23,456.50`; works inside a react-hook-form `Controller`. `date-picker.test.tsx`: opens, picking a day calls `onChange("2026-11-09")`, Escape closes and restores focus, days outside `min`/`max` disabled, clear gives `null`; run with `TZ=UTC` and with `TZ=America/Los_Angeles` to prove no day shift. `money-display.test.tsx` and `date-display.test.tsx`: output text, negative and signed forms, `<time dateTime>`.
- End-to-end (`pnpm test:e2e -- tests/e2e/ui`): styleguide spec extended so the new section has no axe violations at desktop and 360 px.
- Regression: the rest of `pnpm test`, `pnpm test:int`, `pnpm db:test` (no database changes; run to confirm nothing broke).

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:int && pnpm db:test && pnpm test:e2e -- tests/e2e/ui
plus a look at `/styleguide` in `pnpm dev`.

**Report back:** files changed · test results (passed / failed / not run) · deviations from the plan · follow-ups.

## Found while building

- **Two small library additions**, so components don't format or convert themselves (LB-01): `formatINR(amount, { signed })` adds `+` to positive ledger amounts, and `formatINRInput` gives the ₹-less text MoneyInput shows. `lib/dates.ts` gained `dateStringToLocalDate` and `localDateToDateString` for the picker. All tested in `lib/*.test.ts`.
- **Negative amounts keep Intl's hyphen** (`-₹1,234.05`), not the typographic minus the work order mentioned. This matches `formatINR` from U03a and its round trip with `parseINR`.
- **`DateDisplay` of an instant without time** uses `todayIn(tz, instant)` for its `dateTime` attribute (the calendar day in the workspace time zone).
- **MoneyInput error timing:** "not an amount yet" (`invalid`) shows after blur, so typing `-` or `1.` isn't flagged mid-entry; too many decimals, negative and too large show at once.
- **DatePicker time zones:** component tests run under UTC, America/Los_Angeles and Asia/Kolkata (the latter two catch the two usual off-by-one bugs).
- **Paste in e2e:** Playwright can't read the OS clipboard in every browser, so the e2e test inserts the pasted text as one input event. The component test does the same via a change event.
- **`design-tokens` lint** now covers `components/ui/calendar.tsx` (removed from the deferred list).
- **Bug fixed in U03a's `lib/dates.ts`:** `@date-fns/tz`'s `TZDate` constructor calls `super()` with no arguments, so it reads the current time even when given an instant. With `cacheComponents`, `next build` rejected `/styleguide` for it ("unstable value `new Date()` in a Client Component"), and any page formatting a timestamp would have failed the same way. `todayIn`, `formatDate(instant)` and `formatDateTime` now read time-zone fields through `Intl.DateTimeFormat`; outputs and tests are unchanged. `@date-fns/tz` is no longer imported anywhere (left installed; remove or keep is a follow-up).
- **Calendar day names:** react-day-picker names day buttons "Monday, November 9th, 2026", which axe flags (`label-content-name-mismatch`, visible "9" not in the name). Calendar now uses `formatDayLabel` from `lib/dates.ts`: "9 November 2026, Monday", plus ", today" and ", selected".
- **Inline Calendar at prerender:** a Calendar works out "today" when it renders, so the gallery section sits in `<Suspense>`. In screens the Calendar only renders inside the DatePicker popover, so the server never prerenders it.
- **Hydration fix in the Calendar:** the stock shadcn day button set `data-day` with `toLocaleDateString()`, which differs between the server and an en-IN browser ("12/6/2026" vs "6/12/2026"). It's `YYYY-MM-DD` now. Seen in `pnpm dev`; gone after the fix.
- **Runtime check:** `/styleguide` in `pnpm dev`, screenshots of the section and the open picker; matches DESIGN.md (ink today, violet selection, mono figures, bad-ink error).
