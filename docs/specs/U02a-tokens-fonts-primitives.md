# U02a — Design system: tokens, fonts and primitives

**Goal:** every primitive in mvp-plan §4.2 marked U02 exists in `components/ui/` in the FlowDesk look (DESIGN.md §1.4), with no default shadcn styling left, and is shown in all its states on `/styleguide`. Patterns, the production guard and the gallery's end-to-end tests follow in U02b.

**Read first:** mvp-plan unit U02, §4.1, §4.2 (U02 rows), §4.3 ("Saving", "Loading"). DESIGN.md §0, §1 (all), §2. Prototype CSS in `docs/design/flowdesk-workspace-prototype.html` for exact values (`.btn`, `.seg`, `.pill`, `.drawer`, `.menu`, `.av`, `.tip`, form controls). Base UI docs for each component's data attributes (`node_modules/@base-ui/react`).

**Starting point (§0.6, DESIGN.md §1.4 progress note):** tokens and theme mapping done (§1.2, §1.3 ticked). Restyled: Button, Input, Label, Checkbox, Tabs, Card, Sonner, Alert, InputOTP. Installed but in the default look: Avatar, Badge, Calendar, Chart, Command, Dialog, DropdownMenu, InputGroup, Popover, Select, Separator, Sheet, Skeleton, Switch, Table, Textarea, Tooltip. Not installed: Combobox, Radio. A radio-based segmented control exists as `app/auth/_components/role-switch.tsx` (`SegmentedChoice`). Geist and Geist Mono are wired through `next/font` (variable fonts, so every weight is present).

**Build:**
- **Fonts (§1.1):** confirm, remove nothing that's needed, tick §1.1.
- **Restyle to DESIGN.md §1.4**, in each file's `cva` variants and base classes (no call-site overrides): Avatar (+ group overlap), Badge (pill; `tone` variants from §1.5: neutral, info, good, warn, bad, accent, ink), Command, Dialog (`rounded-panel`, scrim), DropdownMenu, InputGroup, Popover, Select, Separator, Sheet (right, 460 px, full width on phones, `surface-side`, 600 ms `--ease`), Skeleton, Switch (32 × 18, spring thumb), Textarea, Tooltip (ink, 12 px).
- **Add and restyle:** `pnpm dlx shadcn@latest add combobox radio-group`, restyled in the same task (Combobox items as in the Select row; Radio 18 px, ink when checked).
- **SegmentedControl:** move `SegmentedChoice` from `app/auth/_components/role-switch.tsx` to `components/ui/segmented-control.tsx`, generalised to 2–4 options; the auth role switch uses it unchanged in behaviour.
- **Button states:** a `loading` prop on Button (spinner icon, `aria-busy`, click blocked) for §4.3 "Saving", if Button doesn't have one.
- **Motion (DS-03):** every transition and animation added here is off under `prefers-reduced-motion` (through the existing rule in `globals.css`, extended if a component escapes it).
- **Gallery:** `/styleguide` gains a section per primitive, each variant and state side by side: default, hover/focus (described), disabled, loading, error (`aria-invalid`), open (menus, dialog, sheet, popover, tooltip via a trigger). The current token check stays at the top.
- **DESIGN.md:** tick §1.1, §1.4 (with the note below), §1.5's Badge half; update the §1.4 progress note.

**Rules to enforce:** DS-01 (tokens only, no hex, no `zinc|slate|gray|neutral|stone-*`), DS-03 (reduced motion). DS-02 is U02b (`StatusPill`).

**Hard constraints:** CLAUDE.md UI rules: light only (no `dark:`; remove any `dark:` classes the generated files carry), no hard-coded hex, pixel radii or font names outside the token file, no card shadows, no gradients, no emoji, lucide icons at `strokeWidth={1.8}`. Base UI `render` prop, not `asChild`. Never `shadcn add --overwrite` on a restyled component. Rule 11: no new runtime dependencies (`combobox` and `radio-group` come from `@base-ui/react`, already installed; if `shadcn add` tries to install a package, stop and ask).

**Not in this prompt (U02b):** `PageHeader`, `EmptyState`, `StatusPill`, `ConfirmDialog`; `notFound()` in production for `/styleguide`; the gallery axe scan and keyboard end-to-end tests (U02-AC-02, U02-AC-03); DESIGN.md §1.6 and §1.7 ticks. **Later units:** Calendar (U03 `DatePicker`), Table (U13 `DataTable`) and Chart (U39) are restyled in the unit that first uses them (see deviation). Progress (U17 `ProgressMeter`).

**Acceptance:** U02-AC-01 for primitives (patterns in U02b). U02-AC-04 (buttons, pills, inputs and the navigation pill match the prototype side by side), manual.

**Tests to write and run:**
- Component: `components/ui/segmented-control.test.tsx` (arrow keys move the choice, value changes, disabled blocks), `components/ui/switch.test.tsx` (click and Space toggle, `aria-checked`), `components/ui/badge.test.tsx` (each tone renders its label), `components/ui/button.test.tsx` gains `loading` (busy, click blocked).
- Unit: `tests/lint/design-tokens.test.ts`: scans `components/ui/**/*.tsx` and `app/**/*.tsx` for hex colours, `zinc|slate|gray|neutral|stone-<n>` and `dark:` (DESIGN.md §1.7 greps as a test, so DS-01 holds in CI).
- Existing: `tests/e2e/smoke/root.spec.ts` (sign-in still renders and passes axe after the restyles).
- Manual: `/auth/sign-up` role switch works by mouse and arrow keys after the move.
- Manual (U02-AC-04): `/styleguide` next to the prototype at desktop and 360 px; record what matches and what doesn't.

**Done when these pass:**
pnpm typecheck && pnpm lint && pnpm test && pnpm test:e2e

**Report back:** files changed · components added · test results (passed / failed / not run) · the side-by-side notes · deviations from the plan · follow-ups for U02b.

**Deviations from the plan, named:**
- Calendar, Table and Chart are installed today but nothing uses them. DESIGN.md §1.4 says restyle every installed component; this prompt restyles them in the units that build on them (U03, U13, U39) instead, so they're styled against a real use. §1.4 is ticked with that exception written next to it.
- U02 is split a/b as the plan says, but the gallery grows in both halves: U02a adds the primitives' sections (needed to check them by eye), U02b adds patterns and the tests.

**Found while building:**
- Combobox and Radio were written by hand from the shadcn registry source (`shadcn view`) instead of `shadcn add`, because `add combobox` also pulls Button and InputGroup and would have offered to overwrite the restyled ones. Same files, same `@base-ui/react` dependency, nothing new installed.
- Arrow-key movement in SegmentedControl can't be tested in jsdom (Base UI composite navigation needs layout), so that check moved to `tests/e2e/ui/segmented-control.spec.ts` (desktop and 360 px) on the sign-up page.
- The combobox list was narrower than its field; `Combobox.InputGroup` now wraps the field so the whole box is the anchor.
- New tokens in `app/globals.css`: `--shadow-pop` (popovers and menus, DESIGN.md 1.4) and `--shadow-thumb` (switch thumb, prototype `.sw i`).
- `/styleguide` axe scan (manual run, both viewports) found an `aria-label` on a plain `div` and the old token-check hint in `text-dim`; both fixed, then no violations. The page is still behind sign-in; the automated scan is U02b.
- A hydration warning seen while screenshotting came from Playwright's caret hiding in screenshots; without screenshots there are no console errors on `/auth/login` or `/styleguide`.

**Side-by-side (U02-AC-04), 2026-11-29:** prototype sign-in vs `/styleguide`, desktop 1440 and phone 360. Match: ink pill and outline pill buttons (weight 600, 1.5px border, hover lift), inputs (10px radius, 1.5px line-strong, ink on focus), segmented pill (surface-2 track, ink active). Not checked: the lilac navigation pill, which is a sidebar item built in U09.
